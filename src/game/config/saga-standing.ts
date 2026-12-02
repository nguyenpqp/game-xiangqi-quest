import { CHAPTERS, chapterOf, SAGA_SIZE } from './chapters';

export const STARS_PER_LEVEL = 3;
export const SAGA_STARS = SAGA_SIZE * STARS_PER_LEVEL;

/**
 * Where the player stands on the saga, for the map's top scroll. `chapter` is the index into `CHAPTERS` of the level
 * to play next, null in Endless; `toBoss` is how many levels come before that chapter's boss, 0 when the boss is next.
 */
export interface SagaStanding {
	readonly chapter: number | null;
	readonly stars: number;
	readonly toBoss: number | null;
}

/** `next` is the level after the highest cleared; `stars` gives the most stars won on a level, 0 if none. */
export function sagaStanding(next: number, stars: (level: number) => number): SagaStanding {
	let total = 0;
	for (let id = 1; id <= Math.min(next - 1, SAGA_SIZE); id++) total += stars(id);
	const chapter = chapterOf(Math.max(next, 1));
	if (!chapter) return { chapter: null, stars: total, toBoss: null };
	return { chapter: CHAPTERS.indexOf(chapter), stars: total, toBoss: chapter.last - next };
}
