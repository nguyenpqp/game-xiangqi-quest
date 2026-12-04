import type { BoosterHandle, IdleHintHandle } from '@zp/nibble';
import { TutorialHand } from '@zp/nibble/phaser';
import type Phaser from 'phaser';
import { isShowRow, isWelcome, type Level, versusBot } from '../../config';
import {
	dangerTargets,
	type Guidance,
	guidance,
	scan,
	showsBoosterRow,
	showsDanger,
	startHint,
	takeBack,
} from '../../logic/assist';
import { type BotRun, stepFor } from '../../logic/bot';
import { markHintUsed } from '../../logic/round-state';
import type { Move, Square } from '../../logic/xiangqi';
import { hud, playSfx, pointOf, SFX } from '../../view';
import { cellRect, destroy, drawArrow, drawDanger, drawScan, pulseRing } from './assist-draw';
import { teachBasics } from './basics';
import { type BoosterId, unlockedBoosters } from './booster-info';
import { BoosterLessons } from './booster-lesson';
import { boosterSlot, buttonRect } from './booster-slot';
import { showGoalCard } from './goal-card';
import { introduceIdea, introduceRepeat, introduceRound, meetPieces } from './meet';
import { showOwnedGuidance } from './owned-guidance';
import {
	type AssistContext,
	type AssistHost,
	armIdleHint,
	type BoardRound,
	type RoundRecord,
	roundRecord,
	streakOf,
} from './round-assists';
import { Teach } from './teach';

const HAND_DEPTH = 10;

type Show = 'arrow' | 'ring' | 'hand';

export class Assists {
	private readonly guide: Guidance;
	readonly record: RoundRecord | null;
	private readonly idle: IdleHintHandle | null;
	private readonly teach = new Teach();
	private readonly lessons: BoosterLessons;
	private readonly hand: TutorialHand | null;
	private pending: { run: BotRun; show: Show } | null = null;
	private found: { move: Move; show: Show } | null = null;
	private hintMarks: Phaser.GameObjects.GameObject[] = [];
	private scanMarks: Phaser.GameObjects.GameObject[] = [];
	/** Play waits for the goal card, which comes after the welcome's basics: red may move once it is closed. */
	goalCard: 'waiting' | 'open' | 'closed' = 'waiting';

	private readonly scene: Phaser.Scene;
	private readonly ctx: AssistContext;
	private readonly level: Level;
	private readonly top: number;
	private readonly host: AssistHost;
	private readonly boosterRow: boolean;
	private readonly boosterLessons: boolean;

	constructor(
		scene: Phaser.Scene,
		ctx: AssistContext,
		round: BoardRound,
		level: Level,
		top: number,
		host: AssistHost,
	) {
		this.scene = scene;
		this.ctx = ctx;
		this.level = level;
		this.top = top;
		this.host = host;
		// A round against the bot from the first move has no stored line to guide: the stuck rule eases it instead.
		const teaching = versusBot(level) === null;
		this.guide = teaching
			? guidance(streakOf(ctx, level), host.lostOnMoves, isShowRow(level.id))
			: 'none';
		this.record = roundRecord(ctx, level);
		this.hand = this.guide === 'everyMove' ? new TutorialHand(scene, 'assist.hand') : null;
		this.hand?.image.setDepth(HAND_DEPTH);
		// The free Hint's tap needs one to take; its refund puts it back, so the player keeps at most this one.
		if (host.freeHint && ctx.boosters.state('hint').kind !== 'owned')
			ctx.boosters.grant('hint', 1, 'stuck');
		this.boosterRow = showsBoosterRow(level);
		this.boosterLessons = this.boosterRow && teaching;
		const use = {
			hint: () => this.useHint(),
			undo: () => this.useUndo(),
			scan: () => this.useScan(),
		};
		const buttons = this.boosterRow
			? Object.fromEntries(
					unlockedBoosters(level.id).map((id) => [id, this.button(id, use[id])] as const),
				)
			: null;
		if (buttons) hud.layBottomRow(Object.values(buttons));
		this.idle = armIdleHint(
			round,
			level,
			() => this.find('ring'),
			() => this.clearRing(),
		);
		this.lessons = new BoosterLessons(
			ctx,
			round,
			{
				button: (id) => {
					const button = buttons?.[id];
					if (!button) throw new Error(`No ${id} button on level ${level.id}`);
					return buttonRect(button);
				},
				cell: (sq) => cellRect(sq, top),
			},
			level.bait,
		);
		showOwnedGuidance(ctx, level);
		this.lessons.queue(() => meetPieces(ctx, level));
		if (isWelcome(level.id))
			this.lessons.queue(() => teachBasics(scene, round, host.state().position, top, host.info));
		this.lessons.queue(() => introduceRound(ctx, level));
		this.lessons.queue(() => introduceRepeat(ctx, level));
		this.lessons.queue(() => introduceIdea(ctx, level));
		this.lessons.queue(() => this.showGoal());
		this.lessons.queue(() => this.teach.run(ctx, round, level, top));
		if (this.boosterLessons) this.lessons.start();
	}

	private async showGoal(): Promise<void> {
		this.goalCard = 'open';
		await showGoalCard(this.scene, this.level, this.host.state().position, this.top);
		this.goalCard = 'closed';
		this.host.goalClosed();
		if (this.host.freeHint) this.host.say({ key: 'assist.freeHint' });
		this.onRedTurn();
	}

	/** Steps the hint search; true when it took this frame's search time. */
	update(): boolean {
		if (!this.pending) return false;
		const move = stepFor(this.pending.run);
		if (!move) return true;
		const { show } = this.pending;
		this.pending = null;
		this.found = { move, show };
		if (show === 'arrow') {
			playSfx(SFX.hint);
			this.hintMarks = drawArrow(this.scene, move, this.top);
			this.lessons.hintFound(move);
			const first = this.host.state().history.length === 0;
			if (this.guide === 'firstMove' && first) this.host.say({ key: 'assist.firstMove' });
		} else if (show === 'ring') this.hintMarks = [pulseRing(this.scene, move.from, this.top)];
		else this.hand?.loopTap(pointOf(move.from, this.top));
		return true;
	}

	input(): void {
		this.idle?.input();
	}

	/** Marks to draw with the selection of `sq`: its danger squares, and the guiding hand moved to the target. */
	onSelect(sq: Square, targets: readonly Move[]): Phaser.GameObjects.GameObject[] {
		this.teach.tapped(sq);
		this.lessons.tapped(sq);
		const hint = this.found?.move;
		if (this.hand && hint?.from === sq) this.hand.loopTap(pointOf(hint.to, this.top));
		const { position } = this.host.state();
		return showsDanger(this.level)
			? drawDanger(this.scene, dangerTargets(position, targets), this.top)
			: [];
	}

	onMove(move: Move): void {
		this.teach.tapped(move.to);
		this.lessons.tapped(move.to);
		this.clear();
	}

	onRedTurn(): void {
		const { history, undo } = this.host.state();
		const first = history.length === 0;
		if (this.boosterLessons) this.lessons.onRedTurn(undo.length > 0);
		if (this.guide === 'everyMove') this.find('hand');
		else if (this.guide === 'firstMove' && first) this.find('arrow');
	}

	describe(): object {
		const { position } = this.host.state();
		return {
			guidance: this.guide,
			boosterRow: this.boosterRow,
			hint: this.found?.move ?? null,
			searching: this.pending !== null,
			scan: scan(position),
			marks: { hint: this.hintMarks.length, scan: this.scanMarks.length },
			lesson: this.lessons.describe(),
		};
	}

	private button(id: BoosterId, use: () => void): Phaser.GameObjects.Container {
		const canUse = () =>
			!this.host.locked() &&
			(id !== 'undo' || this.host.state().undo.length > 0) &&
			(id !== 'hint' ||
				this.lessons.isTrial('hint') ||
				(this.found ?? this.pending)?.show !== 'arrow');
		const run = (handle: BoosterHandle) => {
			this.input();
			use();
			if (id === 'hint' && this.host.freeHint) handle.refund();
			this.lessons.used(id, handle);
		};
		return boosterSlot(this.scene, this.ctx, id, run, canUse);
	}

	private useHint(): void {
		if (!this.lessons.isTrial('hint')) this.host.restore(markHintUsed(this.host.state()));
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
