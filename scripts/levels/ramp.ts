import {
	type Chapter,
	chapterOf,
	type Lesson,
	type Level,
	type Topic,
} from '../../src/game/config/index.ts';

/** A puzzle's fewest red moves: one count, or a range between the counts of its neighbours. */
type Moves = number | readonly [number, number];

/**
 * The fewest red moves of each puzzle of a chapter, by its place in the chapter. The user asked that each level of a
 * chapter need at least as many moves as the one before, the first one move and the second two. A range sits only
 * between two neighbours that hold its ends, so the order holds whatever the generator finds.
 */
export const RAMPS: Readonly<Record<Topic, readonly Moves[]>> = {
	// Level 2 shows the file in one move, as level 1 shows the rank: a rule shown, not a puzzle yet.
	chariot: [1, 1, 2, 3, 3, 3, [3, 4], 4, 4],
	cannon: [1, 2, 2, [2, 3], 3, 3, 3, 3, 3, 3, 4],
	horse: [1, 2, 2, 3, 3, 3, 4, 4, 4, 4, 4],
	soldier: [1, 2, 2, 3, 3, 3, [3, 4]],
	elephant: [1, 2, 2, 3, 3, 3, [3, 4]],
	// The last Advisor puzzle finds no 3-move position in the pool's attempts, so the chapter holds at 2.
	advisor: [1, 2, 2, 2, 2, 2, 2],
	general: [1, 2, 2, 3, 3, 3, 4],
	check: [1, 2, 2, 3, 3, 3, 3, 3, 3],
	mate1: Array(11).fill(1),
	mate23: [2, 2, 2, 2, 2, 2, 3, 3, 3, 3, 3],
};

export const BOSS_MOVES: readonly [number, number] = [4, 5];

/** Puzzles that may keep several key moves: a fork's captures, or two pieces sharing the work, come in either order. */
const MULTI_KEY: ReadonlySet<Lesson> = new Set([
	'chariot.fork',
	'cannon.fork',
	'horse.fork',
	'cannon.withChariot',
	'horse.withChariot',
	'soldier.withChariot',
]);

interface Place {
	chapter: Chapter;
	/** 0 for the chapter's first level. */
	pos: number;
	puzzles: number;
}

const placeOf = (id: number): Place | null => {
	const chapter = chapterOf(id);
	return chapter
		? { chapter, pos: id - chapter.first, puzzles: chapter.last - chapter.first }
		: null;
};

/** The accepted range of fewest red moves of saga level `id`. */
export function movesOf(id: number): readonly [number, number] {
	const place = placeOf(id);
	if (!place) throw new Error(`level ${id} is outside the saga`);
	if (id === place.chapter.last) return BOSS_MOVES;
	const moves = RAMPS[place.chapter.topic][place.pos];
	if (moves === undefined) throw new Error(`the ${place.chapter.topic} ramp has no level ${id}`);
	return typeof moves === 'number' ? [moves, moves] : moves;
}

/**
 * Spare moves past the fewest: one, none on the two puzzles before a boss (mate in 1 keeps one), two on a boss.
 * The endless bank keeps one.
 */
export function slackOf({ id, kind }: Pick<Level, 'id' | 'kind'>): number {
	const place = placeOf(id);
	if (kind === 'boss') return 2;
	if (!place || place.chapter.topic === 'mate1') return 1;
	return place.pos >= place.puzzles - 2 ? 0 : 1;
}

/** One key move: every mate puzzle, the endless ones too, and from the fourth puzzle of a chapter on. */
export function needsUniqueKey({
	id,
	kind,
	lesson,
}: Pick<Level, 'id' | 'kind' | 'lesson'>): boolean {
	if (kind !== 'puzzle') return false;
	const place = placeOf(id);
	if (!place || place.chapter.topic.startsWith('mate')) return true;
	return place.pos >= 3 && !(lesson && MULTI_KEY.has(lesson));
}
