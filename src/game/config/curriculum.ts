import type { Kind } from '../logic/xiangqi';

/** What a chapter teaches: a piece kind, giving check, mate in 1, or mate in 2 to 3. */
export type Topic = Kind | 'check' | 'mate1' | 'mate23';

/** Every rule the saga teaches, in teaching order; the Rulebook lists them by chapter. */
export const RULES = [
	{ id: 'chariot.move', topic: 'chariot' },
	{ id: 'chariot.capture', topic: 'chariot' },
	{ id: 'chariot.block', topic: 'chariot' },
	{ id: 'cannon.move', topic: 'cannon' },
	{ id: 'cannon.screen', topic: 'cannon' },
	{ id: 'horse.move', topic: 'horse' },
	{ id: 'horse.leg', topic: 'horse' },
	{ id: 'soldier.forward', topic: 'soldier' },
	{ id: 'soldier.sideways', topic: 'soldier' },
	{ id: 'soldier.noBack', topic: 'soldier' },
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
] as const satisfies readonly { id: string; topic: Topic }[];

export type Rule = (typeof RULES)[number];
export type RuleId = Rule['id'];

/** What a combine level is about: it names the level's recipe and its goal card line. */
export const COMBINE_THEMES = [
	'chariot.unguarded',
	'chariot.bait',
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
	'soldier.press',
	'soldier.withChariot',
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
] as const;

/** What a review level is about: it names the level's recipe. */
export const REVIEW_THEMES = [
	'chariot.fork',
	'cannon.twoScreens',
	'horse.journey',
	'soldier.review',
	'elephant.review',
	'advisor.hard',
	'general.review',
	'check.review',
	'mate.soldier',
	'mate.horseCannon',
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
}

/** How black replies when the stored line runs out; a row without one plays `line`. */
export type RowBot = 'flee' | 'fight';

/**
 * learn: a rule's first level. familiar: its practice. combine: older rules mixed in. review, then boss: a chapter's
 * end. `shows: 'capture'` teaches the capture of the rule's piece; `meets` is the kind whose meet card the row shows.
 */
export type Row =
	| (Shape & { readonly role: 'learn'; readonly shows?: 'capture'; readonly bot?: never })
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

const learn = (rule: RuleId): Row => ({ role: 'learn', rules: [rule], moves: 1 });
const familiar = (rule: RuleId, moves: Moves): Row => ({ role: 'familiar', rules: [rule], moves });
const combine = (theme: CombineTheme, moves: Moves, rules: readonly RuleId[]): Row => ({
	role: 'combine',
	rules,
	moves,
	theme,
});
const review = (theme: ReviewTheme, moves: Moves, rules: readonly RuleId[]): Row => ({
	role: 'review',
	rules,
	moves,
	theme,
});
const boss = (bot: RowBot): Row => ({ role: 'boss', rules: [], moves: [4, 5], bot });

/** One block per chapter, in map order. A row's level id is its place in the blocks laid end to end. */
export const CHAPTER_ROWS: Readonly<Record<Topic, readonly Row[]>> = {
	chariot: [
		learn('chariot.move'),
		familiar('chariot.move', 2),
		learn('chariot.capture'),
		familiar('chariot.capture', 2),
		learn('chariot.block'),
		familiar('chariot.block', 2),
		combine('chariot.unguarded', [2, 3], ['chariot.move', 'chariot.capture']),
		combine('chariot.bait', [3, 4], ['chariot.move', 'chariot.capture', 'chariot.block']),
		review('chariot.fork', [3, 4], ['chariot.move', 'chariot.capture', 'chariot.block']),
		boss('flee'),
	],
	cannon: [
		learn('cannon.move'),
		familiar('cannon.move', 2),
		learn('cannon.screen'),
		familiar('cannon.screen', 2),
		combine('cannon.ownScreen', 2, ['cannon.move', 'cannon.screen']),
		combine('cannon.makeScreen', 2, ['cannon.move', 'cannon.screen']),
		combine('cannon.overWall', [2, 3], ['cannon.move', 'cannon.screen']),
		combine('cannon.moveScreen', 3, ['chariot.move', 'cannon.screen', 'cannon.move']),
		combine('cannon.withChariot', 3, ['chariot.move', 'cannon.screen', 'cannon.move']),
		combine(
			'cannon.fork',
			[3, 4],
			['cannon.move', 'cannon.screen', 'chariot.capture', 'chariot.move'],
		),
		review('cannon.twoScreens', 3, ['cannon.move', 'cannon.screen']),
		boss('flee'),
	],
	horse: [
		learn('horse.move'),
		familiar('horse.move', 2),
		learn('horse.leg'),
		familiar('horse.leg', 2),
		combine('horse.legFree', 2, ['horse.move', 'horse.leg']),
		combine('horse.avoidHobble', 2, ['horse.move', 'horse.leg']),
		combine('horse.fork', 3, ['horse.move', 'chariot.move', 'chariot.capture']),
		combine('horse.unblock', [3, 4], ['horse.move', 'chariot.move', 'horse.leg']),
		combine('horse.hidden', [3, 4], ['horse.move', 'horse.leg']),
		combine(
			'horse.withCannon',
			[3, 4],
			['horse.move', 'cannon.move', 'cannon.screen', 'horse.leg'],
		),
		review('horse.journey', [3, 4], ['horse.move', 'horse.leg']),
		boss('flee'),
	],
	soldier: [
		learn('soldier.forward'),
		familiar('soldier.forward', 2),
		learn('soldier.sideways'),
		familiar('soldier.sideways', 2),
		learn('soldier.noBack'),
		familiar('soldier.noBack', 2),
		combine('soldier.press', 3, ['soldier.forward', 'soldier.sideways']),
		combine('soldier.withChariot', 3, ['soldier.sideways', 'chariot.move', 'chariot.capture']),
		review('soldier.review', [2, 3], ['soldier.sideways', 'soldier.noBack', 'soldier.forward']),
		boss('flee'),
	],
	elephant: [
		learn('elephant.move'),
		familiar('elephant.move', 2),
		learn('elephant.eye'),
		familiar('elephant.eye', 2),
		learn('elephant.river'),
		familiar('elephant.river', 2),
		combine('elephant.guard', [2, 3], ['elephant.move', 'elephant.eye']),
		combine('elephant.combine', 3, ['elephant.move', 'chariot.move', 'chariot.capture']),
		review('elephant.review', [2, 3], ['elephant.move', 'elephant.eye', 'elephant.river']),
		boss('flee'),
	],
	advisor: [
		learn('advisor.move'),
		familiar('advisor.move', 2),
		combine('advisor.combine', 2, ['advisor.move', 'chariot.move']),
		combine('advisor.withHorse', [2, 3], ['advisor.move', 'horse.move', 'horse.leg']),
		combine('advisor.withCannon', [2, 3], ['advisor.move', 'cannon.screen']),
		combine('advisor.guards', [2, 3], ['advisor.move', 'elephant.move', 'elephant.eye']),
		review('advisor.hard', 2, ['advisor.move']),
		boss('flee'),
	],
	general: [
		learn('general.move'),
		familiar('general.move', 2),
		learn('general.face'),
		familiar('general.face', 2),
		combine('general.pin', [2, 3], ['general.face', 'chariot.move', 'chariot.capture']),
		combine(
			'general.combine',
			[3, 4],
			['general.move', 'chariot.move', 'chariot.capture', 'general.face'],
		),
		review('general.review', [2, 3], ['general.move', 'general.face']),
		boss('flee'),
	],
	check: [
		learn('check.give'),
		familiar('check.give', 2),
		learn('check.pin'),
		familiar('check.pin', 2),
		learn('check.escape'),
		familiar('check.escape', [1, 2]),
		combine('check.counter', 2, ['check.escape', 'check.give']),
		combine('check.safe', 3, ['check.give', 'chariot.move', 'horse.move']),
		review('check.review', [2, 3], ['check.give', 'check.escape', 'check.pin']),
		boss('flee'),
	],
	mate1: [
		learn('mate.one'),
		familiar('mate.one', 1),
		learn('mate.noMoves'),
		familiar('mate.noMoves', [1, 2]),
		combine('mate.faceGeneral', 1, ['mate.one', 'general.face']),
		combine('mate.trough', 2, ['mate.one', 'check.give', 'horse.move']),
		review('mate.soldier', 2, ['mate.one', 'check.give']),
		boss('fight'),
	],
	mate23: [
		learn('mate.doubleChariot'),
		familiar('mate.doubleChariot', 2),
		learn('mate.horseCannon'),
		familiar('mate.horseCannon', 2),
		learn('mate.doubleCannon'),
		familiar('mate.doubleCannon', [1, 2]),
		combine('mate.bottomChariot', 2, ['mate.one', 'check.give', 'chariot.move']),
		combine('mate.doubleCannon', [2, 3], ['mate.doubleCannon', 'check.give', 'cannon.move']),
		combine('mate.doubleChariot', 3, ['mate.doubleChariot', 'check.give', 'chariot.move']),
		combine('mate.trough', 3, ['mate.one', 'check.give', 'horse.move']),
		review('mate.horseCannon', 3, ['mate.horseCannon', 'check.give', 'horse.move', 'cannon.move']),
		boss('fight'),
	],
};

export type LevelRow = Row & { readonly id: number; readonly topic: Topic };

/** Every saga level's row, ids 1 on. */
export const CURRICULUM: readonly LevelRow[] = (
	Object.entries(CHAPTER_ROWS) as [Topic, readonly Row[]][]
)
	.flatMap(([topic, rows]) => rows.map((row) => ({ ...row, topic })))
	.map((row, i) => ({ ...row, id: i + 1 }));

/** Undefined for level 0 and the endless bank. */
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
