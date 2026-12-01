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
import type { BotRun } from '../../logic/bot';
import { markHintUsed, type RoundState } from '../../logic/round-state';
import type { Move, Square } from '../../logic/xiangqi';
import { hud, playSfx, pointOf, SFX } from '../../view';
import { drawArrow, drawDanger, drawScan, pulseRing } from './assist-draw';
import { type AssistContext, armIdleHint, RoundRecord, streakOf } from './round-assists';
import { Teach } from './teach';

/** Nodes the hint search visits per frame, as the bot does. */
const HINT_NODES_PER_FRAME = 30;
const BOOSTER_ICONS = {
	hint: 'ui/booster-hint',
	undo: 'ui/booster-undo',
	scan: 'ui/booster-scan',
} as const;
const HAND_DEPTH = 10;

/** What the assists need of the board scene. */
export interface AssistHost {
	state(): RoundState;
	/** The player may not act now (a move animates, the bot thinks, the round is over). */
	locked(): boolean;
	/** Puts a new round state on the board and redraws its pieces. */
	restore(state: RoundState): void;
}

/** How the hint shows once found: the Hint's arrow, the idle hint's ring, or the guiding hand. */
type Show = 'arrow' | 'ring' | 'hand';

/** Boosters, danger squares, the idle hint, fail-streak guidance and the first-level Tutorial of one round. */
export class Assists {
	private readonly guide: Guidance;
	readonly record: RoundRecord;
	private readonly idle: IdleHintHandle | null;
	private readonly teach: Teach;
	private readonly hand: TutorialHand | null;
	private pending: { run: BotRun; show: Show } | null = null;
	/** The hint on the board and how it shows. */
	private found: { move: Move; show: Show } | null = null;
	private marks: Phaser.GameObjects.GameObject[] = [];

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
		const move = this.pending?.run.step(HINT_NODES_PER_FRAME);
		if (!move || !this.pending) return;
		const { show } = this.pending;
		this.pending = null;
		this.found = { move, show };
		if (show === 'arrow') {
			playSfx(SFX.hint);
			this.marks.push(...drawArrow(this.scene, move, this.top));
		} else if (show === 'ring') this.marks.push(pulseRing(this.scene, move.from, this.top));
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

	/** Red to move: guidance shows the move, every move after 3 fails, the first after 2. */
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
		};
	}

	private button(id: keyof typeof BOOSTER_ICONS, use: () => void): Phaser.GameObjects.Container {
		const canUse = () =>
			!this.host.locked() && (id !== 'undo' || this.host.state().undo.length > 0);
		return boosterButton(this.scene, id, {
			boosters: this.ctx.boosters,
			icon: BOOSTER_ICONS[id],
			// A booster tap is input; without this the idle hint never came back after an Undo in `pnpm dev`.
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

	private useScan(): void {
		this.clear();
		this.marks = drawScan(this.scene, scan(this.host.state().position), this.top);
	}

	/** Starts the hint search; false when red cannot move now, for the idle hint to wait. */
	private find(show: Show): void | false {
		if (this.host.locked() || (show === 'ring' && (this.found || this.pending))) return false;
		this.clear();
		this.pending = { run: startHint(this.host.state()), show };
	}

	/** Input clears the idle ring only: a Hint or guidance stays until the move. */
	private clearRing(): void {
		if ((this.found ?? this.pending)?.show === 'ring') this.clear();
	}

	private clear(): void {
		for (const mark of this.marks) mark.destroy();
		this.marks = [];
		this.pending = null;
		this.found = null;
		this.hand?.stopLoop();
	}
}
