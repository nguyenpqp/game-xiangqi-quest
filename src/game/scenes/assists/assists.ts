import type { IdleHintHandle, LevelRound } from '@zp/nibble';
import { boosterButton, TutorialHand } from '@zp/nibble/phaser';
import type Phaser from 'phaser';
import type { Level } from '../../config';
import {
	dangerTargets,
	type Guidance,
	guidance,
	scan,
	showsDanger,
	startHint,
	takeBack,
} from '../../logic/assist';
import { type BotRun, stepFor } from '../../logic/bot';
import { markHintUsed, type RoundState } from '../../logic/round-state';
import type { Move, Square } from '../../logic/xiangqi';
import { hud, playSfx, pointOf, SFX } from '../../view';
import { drawArrow, drawDanger, drawScan, pulseRing } from './assist-draw';
import { type AssistContext, armIdleHint, RoundRecord, streakOf } from './round-assists';
import { Teach } from './teach';

const BOOSTER_ICONS = {
	hint: 'ui/booster-hint',
	undo: 'ui/booster-undo',
	scan: 'ui/booster-scan',
} as const;
const HAND_DEPTH = 10;

export interface AssistHost {
	state(): RoundState;
	/** The player may not act now (a move animates, the bot thinks, the round is over). */
	locked(): boolean;
	restore(state: RoundState): void;
}

type Show = 'arrow' | 'ring' | 'hand';

export class Assists {
	private readonly guide: Guidance;
	readonly record: RoundRecord;
	private readonly idle: IdleHintHandle | null;
	private readonly teach: Teach;
	private readonly hand: TutorialHand | null;
	private pending: { run: BotRun; show: Show } | null = null;
	private found: { move: Move; show: Show } | null = null;
	private hintMarks: Phaser.GameObjects.GameObject[] = [];
	private scanMarks: Phaser.GameObjects.GameObject[] = [];

	private readonly scene: Phaser.Scene;
	private readonly ctx: AssistContext;
	private readonly level: Level;
	private readonly top: number;
	private readonly host: AssistHost;

	constructor(
		scene: Phaser.Scene,
		ctx: AssistContext,
		round: LevelRound,
		level: Level,
		top: number,
		host: AssistHost,
	) {
		this.scene = scene;
		this.ctx = ctx;
		this.level = level;
		this.top = top;
		this.host = host;
		this.guide = guidance(streakOf(ctx, level));
		this.record = new RoundRecord(ctx, level);
		this.hand = this.guide === 'everyMove' ? new TutorialHand(scene, 'assist.hand') : null;
		this.hand?.image.setDepth(HAND_DEPTH);
		hud.layBottomRow([
			this.button('hint', () => this.useHint()),
			this.button('undo', () => this.useUndo()),
			this.button('scan', () => this.useScan()),
		]);
		this.idle = armIdleHint(
			round,
			level,
			() => this.find('ring'),
			() => this.clearRing(),
		);
		this.teach = new Teach(ctx, round, level, top);
		this.onRedTurn();
	}

	update(): void {
		const move = this.pending && stepFor(this.pending.run);
		if (!move || !this.pending) return;
		const { show } = this.pending;
		this.pending = null;
		this.found = { move, show };
		if (show === 'arrow') {
			playSfx(SFX.hint);
			this.hintMarks = drawArrow(this.scene, move, this.top);
		} else if (show === 'ring') this.hintMarks = [pulseRing(this.scene, move.from, this.top)];
		else this.hand?.loopTap(pointOf(move.from, this.top));
	}

	input(): void {
		this.idle?.input();
	}

	/** Marks to draw with the selection of `sq`: its danger squares, and the guiding hand moved to the target. */
	onSelect(sq: Square, targets: readonly Move[]): Phaser.GameObjects.GameObject[] {
		this.teach.tapped(sq);
		const hint = this.found?.move;
		if (this.hand && hint?.from === sq) this.hand.loopTap(pointOf(hint.to, this.top));
		const { position } = this.host.state();
		return showsDanger(this.level)
			? drawDanger(this.scene, dangerTargets(position, targets), this.top)
			: [];
	}

	onMove(move: Move): void {
		this.teach.tapped(move.to);
		this.clear();
	}

	onRedTurn(): void {
		const first = this.host.state().history.length === 0;
		if (this.guide === 'everyMove') this.find('hand');
		else if (this.guide === 'firstMove' && first) this.find('arrow');
	}

	describe(): object {
		const { position } = this.host.state();
		return {
			guidance: this.guide,
			hint: this.found?.move ?? null,
			searching: this.pending !== null,
			scan: scan(position),
			marks: { hint: this.hintMarks.length, scan: this.scanMarks.length },
		};
	}

	private button(id: keyof typeof BOOSTER_ICONS, use: () => void): Phaser.GameObjects.Container {
		const canUse = () =>
			!this.host.locked() &&
			(id !== 'undo' || this.host.state().undo.length > 0) &&
			(id !== 'hint' || (this.found ?? this.pending)?.show !== 'arrow');
		return boosterButton(this.scene, id, {
			boosters: this.ctx.boosters,
			icon: BOOSTER_ICONS[id],
			use: () => {
				this.input();
				use();
			},
			canUse,
		});
	}

	private useHint(): void {
		this.host.restore(markHintUsed(this.host.state()));
		this.find('arrow');
	}

	private useUndo(): void {
		this.host.restore(takeBack(this.host.state()));
		this.clear();
		this.onRedTurn();
	}

	/** Scan marks stay until the next move, beside a Hint arrow or the idle ring. */
	private useScan(): void {
		destroy(this.scanMarks);
		this.scanMarks = drawScan(this.scene, scan(this.host.state().position), this.top);
	}

	/** Starts the hint search; false when red cannot move now, for the idle hint to wait. */
	private find(show: Show): void | false {
		if (this.host.locked() || (show === 'ring' && (this.found || this.pending))) return false;
		this.clearHint();
		this.pending = { run: startHint(this.host.state()), show };
	}

	/** Input clears the idle ring only: a Hint or guidance stays until the move. */
	private clearRing(): void {
		if ((this.found ?? this.pending)?.show === 'ring') this.clearHint();
	}

	private clear(): void {
		this.clearHint();
		destroy(this.scanMarks);
		this.scanMarks = [];
	}

	private clearHint(): void {
		destroy(this.hintMarks);
		this.hintMarks = [];
		this.pending = null;
		this.found = null;
		this.hand?.stopLoop();
	}
}

const destroy = (marks: readonly Phaser.GameObjects.GameObject[]): void => {
	for (const mark of marks) mark.destroy();
};
