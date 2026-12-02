import type { Level } from '../../src/game/config/index.ts';
import { beginnerRecipe } from './beginner.ts';
import { boosterRuleOf } from './booster.ts';
import { TAUGHT_AT } from './early.ts';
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

export const slackOf = ({ id, kind }: Pick<Level, 'id' | 'kind'>): number =>
	id <= 30 ? 2 : kind === 'boss' ? 3 : 1;

export const needsUniqueKey = ({ id, kind }: Pick<Level, 'id' | 'kind'>): boolean =>
	kind === 'puzzle' && id > 40;

function finish(id: number, draft: Draft): Recipe {
	const rule = boosterRuleOf(id);
	return {
		...draft,
		slack: slackOf({ id, kind: draft.kind }),
		unique: needsUniqueKey({ id, kind: draft.kind }),
		...(id < TAUGHT_AT ? { checkFreeId: id } : {}),
		...(rule ? { booster: (level: Omit<Level, 'id'>) => rule({ id, ...level }) } : {}),
	};
}

function sagaDraft(id: number): Draft {
	if (id % 10 === 0) return bossRecipe(id);
	if (id < 40) return beginnerRecipe(id);
	if (id < 50) return mateRecipe(1, 1);
	return id <= 55 ? mateRecipe(2, 2) : mateRecipe(3, 3);
}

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
