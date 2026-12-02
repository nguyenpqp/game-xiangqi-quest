import {
	CHAPTERS,
	chapterOn,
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
import type { Draft, Recipe } from './recipe.ts';

/** One job of the generator: `count` levels from one recipe, attempt `i` seeded by `${name}-${i}`. */
export interface Job {
	name: string;
	recipe: Recipe;
	count: number;
}

export const FIRST_ENDLESS_ID = SAGA_SIZE + 1;

/** The Chariot, Cannon and Horse chapters give two spare moves, bosses included. */
const TWO_SPARE_UNTIL = chapterOn('horse').last;
const UNIQUE_FROM = chapterOn('mate1').first;

export const slackOf = ({ id, kind }: Pick<Level, 'id' | 'kind'>): number =>
	id <= TWO_SPARE_UNTIL ? 2 : kind === 'boss' ? 3 : 1;

/** Mate puzzles, the endless tail too, have one key move. */
export const needsUniqueKey = ({ id, kind }: Pick<Level, 'id' | 'kind'>): boolean =>
	kind === 'puzzle' && id >= UNIQUE_FROM;

function finish(id: number, draft: Draft): Recipe {
	const rule = boosterRuleOf(id);
	const { lesson } = draft;
	return {
		...draft,
		...(lesson ? { prove: (level: Omit<Level, 'id'>) => PROOFS[lesson]({ id, ...level }) } : {}),
		slack: slackOf({ id, kind: draft.kind }),
		unique: needsUniqueKey({ id, kind: draft.kind }),
		...(id < TAUGHT_AT ? { checkFreeId: id } : {}),
		...(rule ? { booster: (level: Omit<Level, 'id'>) => rule({ id, ...level }) } : {}),
	};
}

/**
 * Each chapter's puzzles in lesson order; its boss follows. Mate in 1 shows each classic mate once; mate in 2–3
 * builds the common ones again over more moves, mate in 2 on the first half, mate in 3 on the rest.
 */
const PUZZLES: Record<Topic, readonly Draft[]> = {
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
	).map((l) => shapedMate(l, 1)),
	mate23: [
		shapedMate('mate.doubleChariot', 2),
		shapedMate('mate.bottomChariot', 2),
		shapedMate('mate.trough', 2),
		shapedMate('mate.horseCannon', 2),
		shapedMate('mate.soldier', 2),
		shapedMate('mate.faceGeneral', 2),
		shapedMate('mate.doubleChariot', 3),
		shapedMate('mate.bottomChariot', 3),
		shapedMate('mate.horseCannon', 3),
		shapedMate('mate.trough', 3),
		shapedMate('mate.soldier', 3),
	],
};

const SAGA_DRAFTS: readonly Draft[] = CHAPTERS.flatMap((c) => {
	const puzzles = PUZZLES[c.topic];
	if (puzzles.length !== c.last - c.first)
		throw new Error(
			`the ${c.topic} chapter has ${puzzles.length} puzzles for ${c.last - c.first} levels`,
		);
	return [...puzzles, bossRecipe(c.topic)];
});

const sagaDraft = (id: number): Draft => SAGA_DRAFTS[id - 1] as Draft;

/** What saga level `id` teaches. */
export const lessonOf = (id: number): Lesson | undefined => SAGA_DRAFTS[id - 1]?.lesson;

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
