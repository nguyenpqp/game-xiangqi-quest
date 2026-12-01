import type { GameContext, IdleHintHandle, LevelRound } from '@zp/nibble';
import type { Level } from '../../config';
import { hasIdleHint, IDLE_HINT_MS } from '../../logic/assist';
import { type RoundState, stars, verdict } from '../../logic/round-state';
import { failStreak, type Profile, withFailStreak } from '../../persistence';

/** What the assists use of the kit's `ctx`; free of Phaser, so `runGame` tests it in Node. */
export type AssistContext = Pick<
	GameContext<undefined, Profile>,
	'boosters' | 'save' | 'progress' | 'introduce' | 'paused'
>;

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

	/** The round ended in `state`: won, out of moves, or red with no move. */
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

/** The idle hint of levels 1–40; null on later levels. */
export function armIdleHint(
	round: LevelRound,
	level: Level,
	show: () => void | false,
	clear: () => void,
): IdleHintHandle | null {
	return hasIdleHint(level) ? round.idleHint({ after: IDLE_HINT_MS, show, clear }) : null;
}
