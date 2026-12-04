import type {
	Goal,
	Level,
	LevelRow,
	PuzzleLevel,
	RowBot,
	RuleId,
	Theme,
	Topic,
} from '../../src/game/config/index.ts';
import type { Replies } from '../../src/game/logic/bot/index.ts';
import {
	fileOf,
	type Kind,
	type Position,
	rankOf,
	type Side,
	type Square,
} from '../../src/game/logic/xiangqi/index.ts';
import { ALL, type Placement } from './board.ts';
import type { Cast, ReplyRank } from './cast.ts';
import type { Rng } from './rng.ts';

export interface Layout {
	pieces: Placement[];
	/** Capture goal: index in `pieces` of the black piece to take. */
	target?: number;
	star?: readonly Square[];
}

export interface Start {
	position: Position;
	goal: Goal;
	at: readonly Square[];
}

export interface Recipe {
	kind: 'puzzle' | 'boss';
	goal: Goal['type'];
	/** Draws only kinds the cast allows; null when this draw cannot make a layout. */
	layout(rng: Rng, cast: Cast): Layout | null;
	/** The kinds the level lets on its board. */
	cast: Cast;
	/** Breaks ties between black replies on the stored line; key order when unset. */
	rankReply?: ReplyRank;
	/** The black moves the solver answers red with: the bot's at the level's id. */
	replies: Replies;
	/** The black kinds that move at the level's id (`blackMovesAt`); the rest stand still. */
	movers: ReadonlySet<Kind>;
	/** Accepted range of the fewest red moves that force the goal. */
	moves: readonly [number, number];
	/** moveLimit = minMoves + slack. */
	slack: number;
	/** The solution's first move is the only one that wins within moveLimit. */
	unique: boolean;
	/** Every red move that wins fastest, and every red move of the solution, uses this kind. */
	mover?: Kind;
	/** The solution moves a red piece of each of these kinds at least once. */
	uses?: readonly Kind[];
	teach?: Kind;
	/** Set before check is taught: the fewest red moves need no check, and the solution gives none. */
	checkFree?: true;
	/** Red starts in check: the level teaches getting out of it. */
	startInCheck?: true;
	/** How a mate goal's line ends; a checkmate when unset. */
	ends?: 'stalemate';
	/** Set on the level a booster unlocks on: what the level must hold, and the fields it adds. */
	booster?: (level: Omit<PuzzleLevel, 'id'>) => Pick<Level, 'bait'> | null;
	/** How black replies off the stored line; `line` when unset. */
	bot?: RowBot;
	/** Solver nodes one sample may spend. */
	budget: number;
	accept?(start: Start): boolean;
	/** Set on a saga level: the level, its fields all found, shows what its row teaches. */
	prove?: (level: Omit<PuzzleLevel, 'id'>) => boolean;
}

export type Draft = Omit<
	Recipe,
	| 'slack'
	| 'unique'
	| 'checkFree'
	| 'startInCheck'
	| 'ends'
	| 'booster'
	| 'prove'
	| 'bot'
	| 'cast'
	| 'rankReply'
	| 'replies'
	| 'movers'
>;

/** A saga puzzle or boss before its curriculum row gives it its move count. */
export type Lessoned = Omit<Draft, 'moves'>;

/** How a curriculum row names its recipe: by role and rule (a capture row adds `:capture`), by theme, or the chapter's boss. */
export type RecipeKey =
	| `${'learn' | 'familiar'}:${RuleId}${'' | ':capture'}`
	| Theme
	| `boss:${Topic}`;

/** The recipe a row names: by role and rule, by theme, or the chapter's boss. */
export function recipeKeyOf(row: LevelRow): RecipeKey {
	switch (row.role) {
		case 'learn':
		case 'familiar':
			return `${row.role}:${row.rules[0] as RuleId}${row.shows ? ':capture' : ''}`;
		case 'combine':
		case 'review':
			return row.theme;
		case 'boss':
			return `boss:${row.topic}`;
	}
}

/** One chapter's recipes by key. */
export type Course = Readonly<Partial<Record<RecipeKey, Lessoned>>>;

export const piece = (side: Side, kind: Kind, area?: readonly Square[]): Placement =>
	area ? { side, kind, area } : { side, kind };

export const generals = (redArea?: readonly Square[]): Placement[] => [
	piece('black', 'general'),
	piece('red', 'general', redArea),
];

export const near = (sq: Square, r: number): Square[] =>
	ALL.filter((s) => Math.abs(fileOf(s) - fileOf(sq)) <= r && Math.abs(rankOf(s) - rankOf(sq)) <= r);
