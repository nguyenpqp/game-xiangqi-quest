import type { Level } from '../../src/game/config/index.ts';
import { beginnerRecipe } from './beginner.ts';
import { bossRecipe, mateRecipe } from './mates.ts';
import type { Draft, Recipe } from './recipe.ts';

/** One job of the generator: `count` levels from one recipe, attempt `i` seeded by `${name}-${i}`. */
export interface Job {
	name: string;
	recipe: Recipe;
	count: number;
}

export const SAGA_SIZE = 60;
export const FIRST_ENDLESS_ID = SAGA_SIZE + 1;

/** Spare moves on top of the fewest: 2 in levels 1–30, 3 on the fight bosses, else 1. */
export const slackOf = ({ id, kind }: Pick<Level, 'id' | 'kind'>): number =>
	id <= 30 ? 2 : kind === 'boss' ? 3 : 1;

/** Puzzles from level 41 on, the endless bank included, have a single key move. */
export const needsUniqueKey = ({ id, kind }: Pick<Level, 'id' | 'kind'>): boolean =>
	kind === 'puzzle' && id > 40;

const finish = (id: number, draft: Draft): Recipe => ({
	...draft,
	slack: slackOf({ id, kind: draft.kind }),
	unique: needsUniqueKey({ id, kind: draft.kind }),
});

/** The curriculum of the intent, block by block. */
function sagaDraft(id: number): Draft {
	if (id % 10 === 0) return bossRecipe(id);
	if (id < 40) return beginnerRecipe(id);
	if (id < 50) return mateRecipe(1, 1);
	return id <= 55 ? mateRecipe(2, 2) : mateRecipe(3, 3);
}

/** The endless bank: mate in 2, then 3, then 4; each pool is sorted by search effort. */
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
