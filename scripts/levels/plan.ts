import { chapterOf, chapterOn, type Level, SAGA_SIZE } from '../../src/game/config/index.ts';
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
	return {
		...draft,
		slack: slackOf({ id, kind: draft.kind }),
		unique: needsUniqueKey({ id, kind: draft.kind }),
		...(id < TAUGHT_AT ? { checkFreeId: id } : {}),
		...(rule ? { booster: (level: Omit<Level, 'id'>) => rule({ id, ...level }) } : {}),
	};
}

/** Mate in 2 on the first half of the Mate in 2–3 chapter's puzzles, mate in 3 on the rest. */
function sagaDraft(id: number): Draft {
	const chapter = chapterOf(id);
	if (!chapter) throw new Error(`level ${id} is outside the saga`);
	if (id === chapter.last) return bossRecipe(chapter.topic);
	if (chapter.topic === 'mate1') return mateRecipe(1, 1);
	if (chapter.topic !== 'mate23') return beginnerRecipe(id, chapter);
	const half = Math.ceil((chapter.last - chapter.first) / 2);
	return id < chapter.first + half ? mateRecipe(2, 2) : mateRecipe(3, 3);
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
