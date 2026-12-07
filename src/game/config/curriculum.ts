import type { Kind } from '../logic/xiangqi';
import type { Rung, Strength } from './level-types';
import { ENDGAME_MOVES, MATCH_STAR_MOVES, type Odds, type Play } from './playout';

/**
 * What a chapter teaches: a piece kind, giving check, mate in 1, mate in 2 to 3, the opening of a game, its middle, or a
 * whole game.
 */
export type Topic = Kind | 'check' | 'mate1' | 'mate23' | 'opening' | 'middle' | 'game';

/** Every rule the saga teaches, in teaching order; the Rulebook lists them by chapter. */
export const RULES = [
	{ id: 'chariot.move', topic: 'chariot' },
	{ id: 'chariot.capture', topic: 'chariot' },
	{ id: 'chariot.block', topic: 'chariot' },
	{ id: 'soldier.forward', topic: 'soldier' },
	{ id: 'soldier.sideways', topic: 'soldier' },
	{ id: 'soldier.noBack', topic: 'soldier' },
	{ id: 'cannon.move', topic: 'cannon' },
	{ id: 'cannon.screen', topic: 'cannon' },
	{ id: 'horse.move', topic: 'horse' },
	{ id: 'horse.leg', topic: 'horse' },
	{ id: 'elephant.move', topic: 'elephant' },
	{ id: 'elephant.eye', topic: 'elephant' },
	{ id: 'elephant.river', topic: 'elephant' },
	{ id: 'advisor.move', topic: 'advisor' },
	{ id: 'general.move', topic: 'general' },
	{ id: 'general.face', topic: 'general' },
	{ id: 'check.give', topic: 'check' },
	{ id: 'check.pin', topic: 'check' },
	{ id: 'check.escape', topic: 'check' },
	{ id: 'mate.one', topic: 'mate1' },
	{ id: 'mate.noMoves', topic: 'mate1' },
	{ id: 'mate.doubleChariot', topic: 'mate23' },
	{ id: 'mate.horseCannon', topic: 'mate23' },
	{ id: 'mate.doubleCannon', topic: 'mate23' },
	{ id: 'open.cannon', topic: 'opening', idea: true },
	{ id: 'open.horse', topic: 'opening', idea: true },
	{ id: 'open.chariot', topic: 'opening', idea: true },
	{ id: 'open.guard', topic: 'opening', idea: true },
	{ id: 'mid.loose', topic: 'middle', idea: true },
	{ id: 'mid.value', topic: 'middle', idea: true },
	{ id: 'mid.checkTake', topic: 'middle', idea: true },
	{ id: 'mid.discover', topic: 'middle', idea: true },
] as const satisfies readonly { id: string; topic: Topic; idea?: true }[];

export type Rule = (typeof RULES)[number];
export type RuleId = Rule['id'];

/** What a combine level is about: it names the level's recipe and its goal card line. */
export const COMBINE_THEMES = [
	'chariot.unguarded',
	'chariot.bait',
	'chariot.captureAll',
	'chariot.twoPrey',
	'cannon.ownScreen',
	'cannon.makeScreen',
	'cannon.overWall',
	'cannon.moveScreen',
	'cannon.withChariot',
	'cannon.fork',
	'horse.legFree',
	'horse.avoidHobble',
	'horse.fork',
	'horse.unblock',
	'horse.hidden',
	'horse.withCannon',
	'soldier.withChariot',
	'soldier.flee',
	'elephant.guard',
	'elephant.combine',
	'advisor.combine',
	'advisor.withHorse',
	'advisor.withCannon',
	'advisor.guards',
	'general.pin',
	'general.combine',
	'check.counter',
	'check.safe',
	'mate.faceGeneral',
	'mate.trough',
	'mate.bottomChariot',
	'mate.doubleCannon',
	'mate.doubleChariot',
	'game.finish',
	'game.odds',
	'game.full',
] as const;

/** What a review level is about: it names the level's recipe. */
export const REVIEW_THEMES = [
	'chariot.review',
	'cannon.twoScreens',
	'horse.journey',
	'soldier.review',
	'elephant.review',
	'advisor.hard',
	'general.review',
	'check.review',
	'mate.soldier',
	'mate.horseCannon',
	'open.review',
	'mid.review',
	'game.review',
] as const;

export type CombineTheme = (typeof COMBINE_THEMES)[number];
export type ReviewTheme = (typeof REVIEW_THEMES)[number];
export type Theme = CombineTheme | ReviewTheme;
export const THEMES: readonly Theme[] = [...COMBINE_THEMES, ...REVIEW_THEMES];

/** The fewest red moves: one count, or a range the generator may land in. */
export type Moves = number | readonly [number, number];

interface Shape {
	/** learn, familiar: the one rule taught. combine, review: the rules the level shows. boss: none, all so far. */
	readonly rules: readonly RuleId[];
	readonly moves: Moves;
	/** Played out against the bot from the first move, with no stored line; its moves are those the Hint's win may take. */
	readonly play?: Play;
}

/** How black replies when the stored line runs out; a row without one plays `line`. */
export type RowBot = 'flee' | 'fight';

/**
 * learn: a rule's first level. familiar: its practice. combine: older rules mixed in. review, then boss: a chapter's
 * end. `shows: 'capture'` teaches the capture of the rule's piece; `meets` is the kind whose meet card the row shows.
 * `show`: the game guides each move of the stored line from the first try, for a quiet move the goal cannot pin down.
 */
export type Row =
	| (Shape & {
			readonly role: 'learn';
			readonly shows?: 'capture';
			readonly show?: true;
			readonly bot?: never;
	  })
	| (Shape & {
			readonly role: 'familiar';
			readonly shows?: 'capture';
			readonly meets?: Kind;
			readonly bot?: never;
	  })
	| (Shape & { readonly role: 'combine'; readonly theme: CombineTheme; readonly bot?: RowBot })
	| (Shape & { readonly role: 'review'; readonly theme: ReviewTheme; readonly bot?: never })
	| (Shape & { readonly role: 'boss'; readonly bot?: RowBot });

export type Role = Row['role'];

const learn = (
	rule: RuleId,
	more: { readonly shows?: 'capture'; readonly show?: true; readonly moves?: Moves } = {},
): Row => ({
	role: 'learn',
	rules: [rule],
	moves: 1,
	...more,
});
const familiar = (
	rule: RuleId,
	moves: Moves,
	more: { readonly shows?: 'capture'; readonly meets?: Kind } = {},
): Row => ({ role: 'familiar', rules: [rule], moves, ...more });
const combine = (
	theme: CombineTheme,
	moves: Moves,
	rules: readonly RuleId[],
	bot?: RowBot,
): Row => ({ role: 'combine', rules, moves, theme, ...(bot ? { bot } : {}) });
const review = (theme: ReviewTheme, moves: Moves, rules: readonly RuleId[]): Row => ({
	role: 'review',
	rules,
	moves,
	theme,
});
const boss = (moves: Moves, bot?: RowBot): Row => ({
	role: 'boss',
	rules: [],
	moves,
	...(bot ? { bot } : {}),
});
/** A row of A whole game: an endgame played out against the bot at `strength`. */
const endgameRow = (strength: Strength, attacker?: Kind): Row => ({
	role: 'combine',
	theme: 'game.finish',
	rules: [],
	moves: ENDGAME_MOVES,
	play: { kind: 'endgame', strength, ...(attacker ? { attacker } : {}) },
});
/** A row of A whole game: a full game against the bot at `rung`, black less its `odds`. */
const matchRow = (role: 'combine' | 'review' | 'boss', rung: Rung, odds: Odds = []): Row => {
	const theme = odds.length ? 'game.odds' : 'game.full';
	const play: Play = { kind: 'match', rung, ...(odds.length ? { odds } : {}) };
	const shape = { rules: [], moves: MATCH_STAR_MOVES, play };
	if (role === 'review') return { role, theme: 'game.review', ...shape };
	return role === 'boss' ? { role, ...shape } : { role, theme, ...shape };
};
const CAPTURE = { shows: 'capture' } as const;
const SHOW = { show: true } as const;

/** One block per chapter, in map order. A row's level id is its place in the blocks laid end to end. */
export const CHAPTER_ROWS: Readonly<Record<Topic, readonly Row[]>> = {
	chariot: [
		learn('chariot.move'),
		familiar('chariot.move', 2, { meets: 'soldier' }),
		learn('chariot.capture'),
		familiar('chariot.capture', 2),
		learn('chariot.block'),
		familiar('chariot.block', 2),
		combine('chariot.unguarded', 2, ['chariot.move', 'chariot.capture']),
		combine('chariot.bait', [2, 3], ['chariot.move', 'chariot.capture', 'chariot.block']),
		combine('chariot.captureAll', 2, ['chariot.move', 'chariot.capture']),
		combine('chariot.twoPrey', 3, ['chariot.move', 'chariot.capture']),
		review('chariot.review', 3, ['chariot.move', 'chariot.capture', 'chariot.block']),
		boss([4, 5]),
	],
	soldier: [
		learn('soldier.forward'),
		familiar('soldier.forward', 2),
		learn('soldier.forward', CAPTURE),
		familiar('soldier.forward', 2, CAPTURE),
		learn('soldier.sideways'),
		familiar('soldier.sideways', 2),
		learn('soldier.noBack'),
		familiar('soldier.noBack', 2),
		combine('soldier.withChariot', [2, 3], ['soldier.sideways', 'chariot.move', 'chariot.capture']),
		combine('soldier.flee', 2, ['chariot.move', 'chariot.capture'], 'flee'),
		review('soldier.review', 3, ['soldier.sideways', 'soldier.noBack', 'soldier.forward']),
		boss([4, 5], 'flee'),
	],
	cannon: [
		learn('cannon.move'),
		familiar('cannon.move', 2),
		learn('cannon.screen'),
		familiar('cannon.screen', 2),
		combine('cannon.ownScreen', 2, ['cannon.move', 'cannon.screen']),
		combine('cannon.makeScreen', 2, ['cannon.move', 'cannon.screen']),
		combine('cannon.overWall', [2, 3], ['cannon.move', 'cannon.screen']),
		combine('cannon.withChariot', 3, ['chariot.move', 'cannon.screen', 'cannon.move']),
		combine('cannon.moveScreen', 3, ['chariot.move', 'cannon.screen', 'cannon.move']),
		combine('cannon.fork', 3, ['cannon.move', 'cannon.screen', 'chariot.capture', 'chariot.move']),
		review('cannon.twoScreens', 3, ['cannon.move', 'cannon.screen']),
		boss([4, 5], 'flee'),
	],
	horse: [
		learn('horse.move'),
		familiar('horse.move', 2),
		learn('horse.move', CAPTURE),
		familiar('horse.move', 2, CAPTURE),
		learn('horse.leg'),
		familiar('horse.leg', 2),
		combine('horse.legFree', 2, ['horse.move', 'horse.leg']),
		combine('horse.avoidHobble', 2, ['horse.move', 'horse.leg']),
		combine('horse.hidden', [2, 3], ['horse.move', 'horse.leg']),
		combine('horse.unblock', 3, ['horse.move', 'chariot.move', 'horse.leg']),
		combine('horse.fork', 3, ['horse.move', 'chariot.move', 'chariot.capture']),
		combine('horse.withCannon', 3, ['horse.move', 'cannon.move', 'cannon.screen', 'horse.leg']),
		review('horse.journey', 3, ['horse.move', 'horse.leg']),
		boss([4, 5], 'flee'),
	],
	elephant: [
		learn('elephant.move'),
		familiar('elephant.move', 2),
		learn('elephant.move', CAPTURE),
		familiar('elephant.move', 2, CAPTURE),
		learn('elephant.eye'),
		familiar('elephant.eye', 2),
		learn('elephant.river'),
		familiar('elephant.river', 2),
		combine('elephant.guard', [2, 3], ['elephant.move', 'elephant.eye']),
		combine('elephant.combine', 3, ['elephant.move', 'chariot.move', 'chariot.capture']),
		review('elephant.review', 3, ['elephant.move', 'elephant.eye', 'elephant.river']),
		boss([4, 5], 'flee'),
	],
	advisor: [
		learn('advisor.move'),
		familiar('advisor.move', 2),
		learn('advisor.move', CAPTURE),
		familiar('advisor.move', 2, CAPTURE),
		combine('advisor.combine', 2, ['advisor.move', 'chariot.move']),
		combine('advisor.withHorse', [2, 3], ['advisor.move', 'horse.move', 'horse.leg']),
		combine('advisor.withCannon', [2, 3], ['advisor.move', 'cannon.screen']),
		combine('advisor.guards', [2, 3], ['advisor.move', 'elephant.move', 'elephant.eye']),
		review('advisor.hard', 3, ['advisor.move', 'chariot.move', 'chariot.capture']),
		boss([4, 5], 'flee'),
	],
	general: [
		learn('general.move'),
		familiar('general.move', 2),
		learn('general.move', CAPTURE),
		familiar('general.move', 2, CAPTURE),
		learn('general.face'),
		familiar('general.face', 2),
		combine('general.pin', 2, ['general.face', 'chariot.move', 'chariot.capture']),
		combine('general.combine', 3, [
			'general.move',
			'chariot.move',
			'chariot.capture',
			'general.face',
		]),
		review('general.review', [2, 3], ['general.move', 'general.face']),
		boss([4, 5], 'flee'),
	],
	check: [
		learn('check.give'),
		familiar('check.give', 2),
		learn('check.pin'),
		familiar('check.pin', 2),
		learn('check.escape'),
		familiar('check.escape', 2),
		combine('check.counter', 2, ['check.escape', 'check.give']),
		combine('check.safe', 3, ['check.give', 'chariot.move', 'horse.move']),
		review('check.review', [2, 3], ['check.give', 'check.escape', 'check.pin']),
		boss([4, 5], 'flee'),
	],
	mate1: [
		learn('mate.one'),
		familiar('mate.one', 2),
		combine('mate.faceGeneral', 1, ['mate.one', 'general.face'], 'fight'),
		learn('mate.noMoves'),
		familiar('mate.noMoves', 2),
		combine('mate.trough', 2, ['mate.one', 'check.give', 'horse.move']),
		review('mate.soldier', 2, ['mate.one', 'check.give']),
		boss(2, 'fight'),
	],
	mate23: [
		learn('mate.doubleChariot'),
		familiar('mate.doubleChariot', 2),
		learn('mate.horseCannon'),
		familiar('mate.horseCannon', 2),
		learn('mate.doubleCannon'),
		familiar('mate.doubleCannon', 2),
		combine('mate.bottomChariot', 2, ['mate.one', 'check.give', 'chariot.move']),
		combine('mate.doubleCannon', [2, 3], ['mate.doubleCannon', 'check.give', 'cannon.move']),
		combine('mate.doubleChariot', 3, ['mate.doubleChariot', 'check.give', 'chariot.move']),
		combine('mate.trough', 3, ['mate.one', 'check.give', 'horse.move']),
		review('mate.horseCannon', 3, ['mate.horseCannon', 'check.give', 'horse.move', 'cannon.move']),
		boss(3, 'fight'),
	],
	opening: [
		learn('open.cannon', SHOW),
		familiar('open.cannon', 2),
		learn('open.horse', SHOW),
		familiar('open.horse', [1, 2]),
		learn('open.chariot', SHOW),
		familiar('open.chariot', 2),
		learn('open.guard'),
		familiar('open.guard', 2),
		review('open.review', 3, ['open.chariot', 'open.guard']),
		boss(3, 'fight'),
	],
	middle: [
		learn('mid.loose'),
		familiar('mid.loose', 2),
		learn('mid.value'),
		familiar('mid.value', 2),
		// The idea needs a check and the capture after it.
		learn('mid.checkTake', { moves: 2 }),
		familiar('mid.checkTake', 2),
		learn('mid.discover'),
		familiar('mid.discover', 2),
		review('mid.review', 2, ['mid.discover', 'mid.loose']),
		boss(3, 'fight'),
	],
	// Rungs 2 to 4 win 0.6, 0.4 and 0.2 of full games, the rates the chapter steps through (SPEC 4.7).
	game: [
		endgameRow(1),
		endgameRow(2),
		endgameRow(3, 'cannon'),
		matchRow('combine', 2, ['chariot', 'chariot', 'cannon', 'cannon', 'horse', 'horse']),
		matchRow('combine', 2, ['chariot', 'chariot', 'cannon', 'cannon']),
		matchRow('combine', 2, ['chariot', 'chariot']),
		matchRow('combine', 2, ['chariot']),
		matchRow('combine', 2),
		matchRow('review', 3),
		matchRow('boss', 4),
	],
};

export type LevelRow = Row & { readonly id: number; readonly topic: Topic };

/** Every saga level's row, ids 1 on. */
export const CURRICULUM: readonly LevelRow[] = (
	Object.entries(CHAPTER_ROWS) as [Topic, readonly Row[]][]
)
	.flatMap(([topic, rows]) => rows.map((row) => ({ ...row, topic })))
	.map((row, i) => ({ ...row, id: i + 1 }));

/** Undefined for level 0 and the endless levels. */
export const rowOf = (id: number): LevelRow | undefined => CURRICULUM[id - 1];

const LEARN_AT = new Map(
	CURRICULUM.filter((r) => r.role === 'learn' && !r.shows).map((r) => [r.rules[0] as RuleId, r.id]),
);

/** The level of the rule's learn row; a capture row of the rule's piece does not count. */
export const learnLevelOf = (rule: RuleId): number => LEARN_AT.get(rule) as number;

/** The rules whose learn row is at or before level `id`. */
export const taughtBy = (id: number): ReadonlySet<RuleId> =>
	new Set(RULES.map((r) => r.id).filter((rule) => learnLevelOf(rule) <= id));

/** The `[fewest, most]` red moves the row accepts. */
export const movesRange = ({ moves }: Pick<Row, 'moves'>): readonly [number, number] =>
	typeof moves === 'number' ? [moves, moves] : moves;
