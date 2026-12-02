import {
	CHAPTERS,
	type Lesson,
	type Level,
	SAGA_SIZE,
	type Topic,
} from '../../src/game/config/index.ts';
import { boosterRuleOf } from './booster.ts';
import { CHARIOT } from './course-chariot.ts';
import { CHECK } from './course-check.ts';
import { CANNON, HORSE } from './course-early.ts';
import { ADVISOR, ELEPHANT, GENERAL, SOLDIER } from './course-late.ts';
import { TAUGHT_AT } from './early.ts';
import { bossRecipe, mateRecipe, shapedMate } from './mates.ts';
import { PROOFS } from './proofs.ts';
import { movesOf, needsUniqueKey, slackOf } from './ramp.ts';
import type { Draft, Lessoned, Recipe } from './recipe.ts';

/** One job of the generator: `count` levels from one recipe, attempt `i` seeded by `${name}-${i}`. */
export interface Job {
	name: string;
	recipe: Recipe;
	count: number;
}

export const FIRST_ENDLESS_ID = SAGA_SIZE + 1;

function finish(id: number, draft: Draft): Recipe {
	const rule = boosterRuleOf(id);
	const { lesson } = draft;
	return {
		...draft,
		...(lesson ? { prove: (level: Omit<Level, 'id'>) => PROOFS[lesson]({ id, ...level }) } : {}),
		slack: slackOf({ id, kind: draft.kind }),
		unique: needsUniqueKey({ id, kind: draft.kind, ...(lesson ? { lesson } : {}) }),
		...(id < TAUGHT_AT ? { checkFreeId: id } : {}),
		...(rule ? { booster: (level: Omit<Level, 'id'>) => rule({ id, ...level }) } : {}),
	};
}

/** Mate puzzles later in a chapter stand among more pieces: one more black piece every four. */
const crowdAt = (i: number): number => Math.floor(i / 4);

/**
 * Each chapter's puzzles in lesson order; its boss follows. Mate in 1 shows each classic mate once; mate in 2–3
 * builds the common ones again over more moves, mate in 2 on the first half, mate in 3 on the rest.
 */
const PUZZLES: Record<Topic, readonly Lessoned[]> = {
	chariot: CHARIOT,
	cannon: CANNON,
	horse: HORSE,
	soldier: SOLDIER,
	elephant: ELEPHANT,
	advisor: ADVISOR,
	general: GENERAL,
	check: CHECK,
	mate1: (
		[
			'mate.ironBolt',
			'mate.horseCannon',
			'mate.doubleChariot',
			'mate.doubleCannon',
			'mate.smothered',
			'mate.faceGeneral',
			'mate.trough',
			'mate.fishing',
			'mate.soldier',
			'mate.cornerHorse',
			'mate.bottomChariot',
		] as const
	).map((l, i) => shapedMate(l, crowdAt(i))),
	mate23: (
		[
			'mate.doubleChariot',
			'mate.bottomChariot',
			'mate.trough',
			'mate.horseCannon',
			'mate.soldier',
			'mate.faceGeneral',
			'mate.doubleChariot',
			'mate.bottomChariot',
			'mate.horseCannon',
			'mate.trough',
			'mate.soldier',
		] as const
	).map((l, i) => shapedMate(l, crowdAt(i))),
};

const SAGA_DRAFTS: readonly Lessoned[] = CHAPTERS.flatMap((c) => {
	const puzzles = PUZZLES[c.topic];
	if (puzzles.length !== c.last - c.first)
		throw new Error(
			`the ${c.topic} chapter has ${puzzles.length} puzzles for ${c.last - c.first} levels`,
		);
	return [...puzzles, bossRecipe(c.topic)];
});

/** A saga level's draft, its move count taken from the ramp. */
const sagaDraft = (id: number): Draft => ({
	...(SAGA_DRAFTS[id - 1] as Lessoned),
	moves: movesOf(id),
});

/** What saga level `id` teaches. */
export const lessonOf = (id: number): Lesson | undefined => SAGA_DRAFTS[id - 1]?.lesson;

/** The saga level that first teaches `lesson`. */
export const introOf = (lesson: Lesson): number =>
	SAGA_DRAFTS.findIndex((d) => d.lesson === lesson) + 1;

export const ENDLESS_POOLS: readonly { minMoves: number; count: number }[] = [
	{ minMoves: 2, count: 90 },
	{ minMoves: 3, count: 90 },
	{ minMoves: 4, count: 20 },
];

export function jobs(): Job[] {
	const saga = Array.from({ length: SAGA_SIZE }, (_, i) => ({
		name: `saga-${i + 1}`,
		recipe: finish(i + 1, sagaDraft(i + 1)),
		count: 1,
	}));
	const endless = ENDLESS_POOLS.map(({ minMoves, count }) => ({
		name: `endless-${minMoves}`,
		recipe: finish(FIRST_ENDLESS_ID, mateRecipe(minMoves, minMoves)),
		count,
	}));
	return [...saga, ...endless];
}
