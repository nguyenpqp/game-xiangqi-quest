import type {
	GameContext,
	IdleHintHandle,
	LevelRound,
	ScoreRound,
	TutorialObject,
} from '@zp/nibble';
import { isPickerGame, type Level } from '../../config';
import { hasIdleHint, IDLE_HINT_MS, type Tip } from '../../logic/assist';
import { type RoundState, stars, verdict } from '../../logic/round-state';
import {
	failStreak,
	hadFreeHint,
	type Profile,
	withFailStreak,
	withFreeHint,
} from '../../persistence';

/** What the assists use of the kit's `ctx`; free of Phaser, so `runGame` tests it in Node. */
export type AssistContext = Pick<
	GameContext<undefined, Profile>,
	'boosters' | 'save' | 'progress' | 'introduce' | 'paused' | 'seen'
>;

/** The board's round: a level round, or the welcome's score round. */
export type BoardRound = LevelRound | ScoreRound;

/** What the assists use of the board scene. */
export interface AssistHost {
	state(): RoundState;
	/** The player may not act now (a move animates, the bot thinks, the round is over). */
	locked(): boolean;
	restore(state: RoundState): void;
	say(tip: Tip): void;
	/** The goal card closed: red may make its first move. */
	goalClosed(): void;
	/** The last round of this level ran out of moves: this retry shows the first move. */
	readonly lostOnMoves: boolean;
	/** The stuck rule made the Hint free on this play-out (`eased`). */
	readonly freeHint: boolean;
	/** The goal line and the moves counter above the board. */
	readonly info: readonly TutorialObject[];
}

export const streakOf = (ctx: AssistContext, level: Level): number =>
	failStreak(ctx.save.get(), level.id);

/**
 * One round's part in the Save: its first fail adds 1 to the level's streak and a revive taken after it takes the 1
 * back; a win clears the streak, and the level's first 3-star clear gives a Hint.
 */
export class RoundRecord {
	private readonly ctx: AssistContext;
	private readonly level: Level;
	private readonly starsBefore: number;
	private failed = false;

	constructor(ctx: AssistContext, level: Level) {
		this.ctx = ctx;
		this.level = level;
		this.starsBefore = ctx.progress.stars(level.id);
	}

	ended(state: RoundState): void {
		const end = verdict(state);
		if (end === 'won') {
			this.streak(() => 0);
			if (stars(state) === 3 && this.starsBefore < 3)
				this.ctx.boosters.grant('hint', 1, 'three_stars');
		} else if (end && !this.failed) {
			this.failed = true;
			this.streak((n) => n + 1);
		}
	}

	revived(): void {
		if (!this.failed) return;
		this.failed = false;
		this.streak((n) => n - 1);
	}

	private streak(change: (n: number) => number): void {
		const id = this.level.id;
		this.ctx.save.update((p) => withFailStreak(p, id, change(failStreak(p, id))));
	}
}

/**
 * The stuck rule's free Hint (`eased`): its tap is refunded on the level, and a player who owns none gets one to tap.
 * That one is given once a streak, so leaving the level and coming back gives no second Hint.
 */
export function giveFreeHint(ctx: AssistContext, level: Level): void {
	if (hadFreeHint(ctx.save.get(), level.id) || ctx.boosters.state('hint').kind === 'owned') return;
	ctx.save.update((p) => withFreeHint(p, level.id));
	ctx.boosters.grant('hint', 1, 'stuck');
}

/** The round's record; none on the picker's full game, which keeps no fail streak and gives no 3-star Hint. */
export const roundRecord = (ctx: AssistContext, level: Level): RoundRecord | null =>
	isPickerGame(level) ? null : new RoundRecord(ctx, level);

/** The idle hint of the early levels; null on later levels. */
export function armIdleHint(
	round: BoardRound,
	level: Level,
	show: () => void | false,
	clear: () => void,
): IdleHintHandle | null {
	return hasIdleHint(level) ? round.idleHint({ after: IDLE_HINT_MS, show, clear }) : null;
}
