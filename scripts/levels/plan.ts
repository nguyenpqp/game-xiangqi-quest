import {
	blackMovesAt,
	CURRICULUM,
	chapterOn,
	type LevelRow,
	movesRange,
	type PuzzleLevel,
	rowOf,
	SAGA_SIZE,
	type Topic,
	twinAt,
} from '../../src/game/config/index.ts';
import { repliesAt } from '../../src/game/logic/bot/index.ts';
import type { Kind } from '../../src/game/logic/xiangqi/index.ts';
import { blackStartOf } from './board.ts';
import { boosterRuleOf } from './booster.ts';
import { castAt, EVERY, type ReplyRank, replyRank } from './cast.ts';
import { ADVISOR } from './course/advisor.ts';
import { CANNON } from './course/cannon.ts';
import { CHARIOT } from './course/chariot.ts';
import { CHECK } from './course/check.ts';
import { ELEPHANT } from './course/elephant.ts';
import { GENERAL } from './course/general.ts';
import { HORSE } from './course/horse.ts';
import { MATE1 } from './course/mate1.ts';
import { MATE23 } from './course/mate23.ts';
import { MIDDLE, middleReply } from './course/middle.ts';
import { OPENING, openingReply } from './course/opening.ts';
import { SOLDIER } from './course/soldier.ts';
import { TAUGHT_AT } from './early.ts';
import { BOSS_TOPICS, bossRecipe, mateRecipe } from './mates.ts';
import {
	type Draft,
	type Lessoned,
	piece,
	type Recipe,
	type RecipeKey,
	recipeKeyOf,
} from './recipe.ts';
import { needsUniqueKey, slackOf } from './roles.ts';
import { fitsRow, mateEndOf, quietMiddle, startsInCheck } from './row-checks.ts';

/** One job of the generator: `count` levels from one recipe, attempt `i` seeded by `${name}-${i}`. */
export interface Job {
	name: string;
	recipe: Recipe;
	count: number;
}

export const FIRST_ENDLESS_ID = SAGA_SIZE + 1;

const COURSES = [
	CHARIOT,
	CANNON,
	HORSE,
	SOLDIER,
	ELEPHANT,
	ADVISOR,
	GENERAL,
	CHECK,
	MATE1,
	MATE23,
	OPENING,
	MIDDLE,
];

/** The chapters on a full board rank black's stored replies as a real game plays them. */
const REAL_REPLIES: Readonly<Partial<Record<Topic, ReplyRank>>> = {
	opening: openingReply,
	middle: middleReply,
};

const RECIPES = new Map<RecipeKey, Lessoned>(
	BOSS_TOPICS.map((topic) => [`boss:${topic}`, bossRecipe(topic)] as const),
);
for (const [key, recipe] of COURSES.flatMap((c) => Object.entries(c))) {
	if (RECIPES.has(key as RecipeKey)) throw new Error(`two recipes for ${key}`);
	RECIPES.set(key as RecipeKey, recipe);
}

const ROW_KEYS = new Set(CURRICULUM.map(recipeKeyOf));

/** Puzzle rows that name no recipe yet, and recipes no row names; a full run refuses both. */
export const unplanned = {
	rows: CURRICULUM.filter((r) => !r.play && !RECIPES.has(recipeKeyOf(r))).map((r) => r.id),
	recipes: [...RECIPES.keys()].filter((k) => !ROW_KEYS.has(k)),
};

const PIECE_TOPICS: readonly string[] = [
	'chariot',
	'cannon',
	'horse',
	'soldier',
	'elephant',
	'advisor',
	'general',
];

/** The first level of a piece's chapter shows the piece's card. */
const teachOf = (row: LevelRow): Kind | undefined =>
	row.id === chapterOn(row.topic).first && PIECE_TOPICS.includes(row.topic)
		? (row.topic as Kind)
		: undefined;

/** A meet row's layout holds a black piece of the kind it meets. */
const withMeet =
	(layout: Lessoned['layout'], kind: Kind): Lessoned['layout'] =>
	(rng, cast) => {
		const drawn = layout(rng, cast);
		if (!drawn || drawn.pieces.some((p) => p.side === 'black' && p.kind === kind)) return drawn;
		return { ...drawn, pieces: [...drawn.pieces, piece('black', kind)] };
	};

/** A twin row's layout ends with the black twin on a point a real game starts it on. */
const withTwin = (layout: Lessoned['layout'], kind: Kind): Lessoned['layout'] => {
	const twin = piece('black', kind, blackStartOf(kind));
	return (rng, cast) => {
		const drawn = layout(rng, cast);
		return drawn && { ...drawn, pieces: [...drawn.pieces, twin] };
	};
};

/** A saga row draws its kinds from the row and ranks its stored replies (`replyRank`); endless keeps every kind. */
function finish(id: number, draft: Draft, row?: LevelRow): Recipe {
	const rule = boosterRuleOf(id);
	const cast = row ? castAt(id) : EVERY;
	return {
		...draft,
		cast,
		replies: repliesAt(id),
		movers: blackMovesAt(id),
		...(row
			? {
					prove: (level: Omit<PuzzleLevel, 'id'>) => fitsRow({ id, ...level }),
					rankReply: REAL_REPLIES[row.topic] ?? replyRank(cast, row.bot === 'flee'),
				}
			: {}),
		...(row?.bot ? { bot: row.bot } : {}),
		slack: slackOf(id),
		unique: needsUniqueKey(id, draft.kind, draft.goal),
		...(id < TAUGHT_AT || quietMiddle(id) ? { checkFree: true } : {}),
		...(startsInCheck(id) ? { startInCheck: true } : {}),
		...(mateEndOf(id) === 'stalemate' ? { ends: 'stalemate' } : {}),
		...(rule ? { booster: (level: Omit<PuzzleLevel, 'id'>) => rule({ id, ...level }) } : {}),
	};
}

/** Saga level `id`'s recipe, its move count from its row; null while the row names no recipe. */
export function sagaRecipe(id: number): Recipe | null {
	const row = rowOf(id);
	const recipe = row && RECIPES.get(recipeKeyOf(row));
	if (!row || !recipe) return null;
	const teach = teachOf(row);
	const meets = row.role === 'familiar' ? row.meets : undefined;
	const twin = twinAt(id);
	const met = meets ? withMeet(recipe.layout, meets) : recipe.layout;
	const layout = twin ? withTwin(met, twin) : met;
	return finish(
		id,
		{ ...recipe, layout, moves: movesRange(row), ...(teach ? { teach } : {}) },
		row,
	);
}

export const ENDLESS_POOLS: readonly { minMoves: number; count: number }[] = [
	{ minMoves: 2, count: 90 },
	{ minMoves: 3, count: 90 },
	{ minMoves: 4, count: 20 },
];

/** Saga level `id`'s job, its attempts seeded `saga-<id>-<i>`; null while its row names no recipe. */
export function sagaJob(id: number): Job | null {
	const recipe = sagaRecipe(id);
	return recipe ? { name: `saga-${id}`, recipe, count: 1 } : null;
}

/** A job for each saga row that names a recipe, then the endless pools. */
export function jobs(): Job[] {
	const saga = CURRICULUM.flatMap(({ id }) => sagaJob(id) ?? []);
	const endless = ENDLESS_POOLS.map(({ minMoves, count }) => ({
		name: `endless-${minMoves}`,
		recipe: finish(FIRST_ENDLESS_ID, mateRecipe(minMoves, minMoves)),
		count,
	}));
	return [...saga, ...endless];
}
