import type { BoosterHandle, DesignPoint, DesignRect, Tutorial } from '@zp/nibble';
import { type Move, type MoveKey, parseMoveKey, type Square } from '../../logic/xiangqi';
import { type BoosterId, boosterCard } from './booster-info';
import type { AssistContext, BoardRound } from './round-assists';

/** Where the lesson's holes go, in design px. */
export interface LessonBoard {
	button(id: BoosterId): DesignRect;
	cell(sq: Square): DesignRect;
}

export const centre = (r: DesignRect): DesignPoint => ({
	x: r.x + r.width / 2,
	y: r.y + r.height / 2,
});

/**
 * The forced Tutorial of a booster, at the first round where it is unlocked and on every play of its unlock level:
 * the fog leaves only the button open, and the player taps it for real, for free. A Hint then makes the player play
 * the arrow's move. Undo needs a move to take back: on a level with a `bait`, the lesson makes the player play it
 * first and waits for black's answer; on any other, it waits for the player's first move. The booster's card closes
 * the lesson. The trial use is refunded, so replays never stack uses, and a Hint used in it costs no star.
 */
export class BoosterLessons {
	private readonly ctx: AssistContext;
	private readonly round: BoardRound;
	private readonly board: LessonBoard;
	private readonly bait: Move | undefined;
	private tutorial: Tutorial | null = null;
	private trial: BoosterId | null = null;
	private waitFor: Square | null = null;
	/** The trial Hint ran and its arrow is not found yet. */
	private awaitArrow = false;
	private arrow: Move | null = null;
	/** Red has a move to take back: Undo's lesson then needs no bait. */
	private canUndo = false;
	/** Resolves at the next red turn with a move to take back. */
	private undoable: (() => void) | null = null;
	/** The round's Tutorials in order, one open at a time. */
	private chain: Promise<void> = Promise.resolve();
	private undoQueued = false;

	constructor(ctx: AssistContext, round: BoardRound, board: LessonBoard, bait?: MoveKey) {
		this.ctx = ctx;
		this.round = round;
		this.board = board;
		this.bait = bait === undefined ? undefined : parseMoveKey(bait);
	}

	/** Runs `lesson` once every Tutorial queued before it has ended. */
	queue(lesson: () => Promise<void>): void {
		this.chain = this.chain.then(lesson).catch((error: unknown) => console.error(error));
	}

	/** Queues the round's booster lessons: Undo's at once on a level with a bait, else at the first move to take back. */
	start(): void {
		this.queue(() => this.teach('hint'));
		this.queue(() => this.teach('scan'));
		if (this.bait) this.queueUndo();
	}

	/** Red is to move. */
	onRedTurn(canUndo: boolean): void {
		this.canUndo = canUndo;
		if (!canUndo) return;
		this.undoable?.();
		this.undoable = null;
		this.queueUndo();
	}

	/** True while the lesson waits for the tap on `id`: that use is the free trial. */
	isTrial(id: BoosterId): boolean {
		return this.trial === id;
	}

	/** For `gameDebug.describe()`: the booster whose trial tap the lesson waits for, and the square it waits on. */
	describe(): object {
		return { trial: this.trial, waitFor: this.waitFor };
	}

	/** The booster's tap ran its use. */
	used(id: BoosterId, handle: BoosterHandle): void {
		if (this.trial !== id) return;
		handle.refund();
		this.trial = null;
		// The Hint's step stays drawn until its arrow is found, so the board stays closed meanwhile.
		if (id === 'hint') this.awaitArrow = true;
		else this.tutorial?.next();
	}

	/** The Hint's search found its arrow. */
	hintFound(move: Move): void {
		if (!this.awaitArrow) return;
		this.awaitArrow = false;
		this.arrow = move;
		this.tutorial?.next();
	}

	/** A tap on a board square, or a move's target. */
	tapped(sq: Square): void {
		if (sq !== this.waitFor) return;
		this.waitFor = null;
		this.tutorial?.next();
	}

	async teach(id: BoosterId): Promise<void> {
		if (this.ctx.boosters.state(id).kind === 'locked') return;
		// Another lesson's move may have moved the bait's piece: with a move to take back, Undo needs no bait.
		const bait = id === 'undo' && !this.canUndo ? this.bait : undefined;
		this.tutorial = this.round.tutorial(`tutorial.booster.${id}`, {
			steps: id === 'hint' || bait ? 3 : 1,
			seenAt: 'start',
			back: 'ignore',
		});
		if (!this.tutorial) return;
		// The tap needs one to take; the refund puts it back, so a lesson left before its tap keeps at most this one.
		if (this.ctx.boosters.state(id).kind !== 'owned') this.ctx.boosters.grant(id, 1, 'tutorial');
		if (bait) {
			const answered = new Promise<void>((resolve) => (this.undoable = resolve));
			if (!(await this.play(bait))) return;
			await answered;
		}
		this.trial = id;
		const button = this.board.button(id);
		const tapped = await this.tutorial.step({
			holes: [button],
			hand: { tap: centre(button) },
			tip: `lesson.booster.${id}`,
		});
		this.trial = null;
		this.awaitArrow = false;
		const arrow = this.arrow;
		this.arrow = null;
		if (tapped !== 'next') return;
		if (arrow && !(await this.play(arrow))) return;
		await this.ctx.introduce(boosterCard(id, this.ctx.boosters.state(id)));
	}

	private queueUndo(): void {
		if (this.undoQueued) return;
		this.undoQueued = true;
		this.queue(() => this.teach('undo'));
	}

	/** Two steps on `move`: tap its piece, then its target. False when the Tutorial ended first. */
	private async play(move: Move): Promise<boolean> {
		for (const [sq, tip] of [
			[move.from, 'assist.tapPiece'],
			[move.to, 'assist.tapTarget'],
		] as const) {
			this.waitFor = sq;
			const cell = this.board.cell(sq);
			const end = await this.tutorial?.step({ holes: [cell], hand: { tap: centre(cell) }, tip });
			if (end !== 'next') {
				this.waitFor = null;
				return false;
			}
		}
		return true;
	}
}
