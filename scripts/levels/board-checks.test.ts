import { describe, expect, it } from 'vitest';
import {
	blackKindsAt,
	CURRICULUM,
	type Level,
	type LevelRow,
	learnLevelOf,
	type PuzzleLevel,
	redKindsAt,
	rowOf,
	sagaLevels,
	type Theme,
	type Topic,
} from '../../src/game/config/index.ts';
import type { Kind } from '../../src/game/logic/xiangqi/index.ts';
import {
	boardProblems,
	chapterMoveProblems,
	ledger,
	ledgerProblems,
	type MoveCaps,
} from './board-checks.ts';
import { rowProblems } from './row-checks.ts';

const rowWhere = (test: (row: LevelRow) => boolean, what: string): LevelRow => {
	const row = CURRICULUM.find(test);
	if (!row) throw new Error(`no row ${what}`);
	return row;
};
const themeRow = (theme: Theme): LevelRow =>
	rowWhere((r) => 'theme' in r && r.theme === theme, `of theme ${theme}`);
const roleRow = (role: LevelRow['role'], topic: Topic): LevelRow =>
	rowWhere((r) => r.role === role && r.topic === topic, `${role} of ${topic}`);
const rowAt = (id: number): LevelRow => rowOf(id) as LevelRow;

const level = (id: number, fen: string, extra: Partial<PuzzleLevel> = {}): Level => ({
	id,
	kind: 'puzzle',
	fen,
	goal: { type: 'capture', square: 0 },
	minMoves: 1,
	moveLimit: 3,
	bot: 'line',
	solution: [],
	...extra,
});

/** The stored bank's Hint lesson: a red Soldier wall and a black Horse guard, in the Chariot's chapter. */
const HINT_BOARD = '1R1a1k3/nn7/3P5/9/9/9/9/3K5/9/9 w - - 0 1';
/** Generals and one red Chariot, the kinds the welcome shows. */
const PLAIN = '3k5/9/9/9/9/9/9/9/9/R3K4 w - - 0 1';

const problems = (lvl: Level, row = rowAt(lvl.id)): string[] => [...boardProblems(lvl, row)];

// A beginner meets each kind on a level of its own (review R3, R5): no piece of a kind the table has not opened.
describe('boardProblems: the kinds a start board holds', () => {
	const hint = themeRow('chariot.unguarded').id;
	const redSoldier = 'a red soldier stands on the board before its chapter';
	const blackHorse = 'a black horse stands on the board before the player meets it';

	it('refuses a red kind before its chapter opens', () => {
		expect(redKindsAt(hint).has('soldier')).toBe(false);
		expect(problems(level(hint, HINT_BOARD))).toContain(redSoldier);
		const open = rowWhere((r) => redKindsAt(r.id).has('soldier'), 'with red soldiers').id;
		expect(problems(level(open, HINT_BOARD))).not.toContain(redSoldier);
	});

	it('refuses a black kind before the player meets it', () => {
		expect(problems(level(hint, HINT_BOARD))).toContain(blackHorse);
		const met = rowWhere((r) => blackKindsAt(r.id).has('horse'), 'with black horses').id;
		expect(problems(level(met, HINT_BOARD))).not.toContain(blackHorse);
	});

	it('accepts a board of Generals and the Chariot from the first level on', () => {
		expect(problems(level(1, PLAIN))).toEqual([]);
	});

	it('runs inside rowProblems, so the generator refuses such a board', () => {
		const stored = level(hint, HINT_BOARD, { solution: ['b9b8', 'a8b6', 'b8b6'] });
		const found = [...rowProblems(stored)];
		expect(found).toContain(redSoldier);
		expect(found).toContain(blackHorse);
	});
});

const meetRow = (meets: Kind): LevelRow => ({
	id: 2,
	topic: 'chariot',
	role: 'familiar',
	rules: ['chariot.move'],
	moves: 2,
	meets,
});

// A meet row exists to show its kind's card; a board without that kind shows nothing new.
describe('boardProblems: a meet row and the row bot', () => {
	const gates = {
		redKindsAt,
		blackKindsAt: () => new Set<Kind>(['general', 'soldier']),
		twinAt: () => undefined,
	};

	it('refuses a meet row whose board lacks the kind it meets', () => {
		const missing = 'its meet row holds no soldier';
		expect([...boardProblems(level(2, PLAIN), meetRow('soldier'), gates)]).toContain(missing);
		const withSoldier = level(2, '3k5/9/4p4/9/9/9/9/9/9/R3K4 w - - 0 1');
		expect([...boardProblems(withSoldier, meetRow('soldier'), gates)]).toEqual([]);
	});

	// The bot style is a new thing of its own: it must come from the row, never from the recipe.
	it('refuses a level whose bot is not its row bot', () => {
		const learn = learnLevelOf('chariot.move');
		expect(problems(level(learn, PLAIN, { bot: 'flee' }))).toContain(
			'its bot plays flee, its row line',
		);
		const flee = rowWhere((r) => r.bot === 'flee', 'with a flee bot');
		expect(problems(level(flee.id, PLAIN, { bot: 'flee' }), flee).join()).not.toMatch(/its bot/);
	});
});

// Each level brings at most one new thing (review R3): the ledger counts them over a whole bank.
describe('ledger: the new things of each level', () => {
	const block = learnLevelOf('chariot.block');

	it('counts a kind first seen beside the learn rule as a second thing', () => {
		const bank = [level(block, '3k5/9/9/9/9/n8/9/9/9/R3K4 w - - 0 1')];
		expect(ledger(bank).get(block)).toEqual(['the rule chariot.block', 'the horse']);
		expect([...ledgerProblems(bank)].map((p) => p.problem)).toEqual([
			'it brings 2 new things: the rule chariot.block, the horse',
		]);
	});

	it('counts a learn row on the welcome kinds as one thing', () => {
		const bank = [level(block, PLAIN)];
		expect(ledger(bank).get(block)).toEqual(['the rule chariot.block']);
		expect([...ledgerProblems(bank)]).toEqual([]);
	});

	// The user: hiding every picture on the level that also brings something new is a jump in what to learn.
	it('counts the step to the character alone as a thing of its own, and a smaller picture as nothing', () => {
		const look = (share: number) => (id: number) => ({ iconShare: id === block ? share : 0.7 });
		const bank = [level(block, PLAIN)];
		expect(ledger(bank, look(0)).get(block)).toEqual([
			'the rule chariot.block',
			'the character alone',
		]);
		expect(ledger(bank, look(0.5)).get(block)).toEqual(['the rule chariot.block']);
	});

	it('counts the kind a level teaches as one thing with its rule', () => {
		const at = learnLevelOf('cannon.move');
		const bank = [level(at, '3k5/9/9/9/9/9/9/9/9/C3K4 w - - 0 1', { teach: 'cannon' })];
		expect(ledger(bank).get(at)).toEqual(['the rule cannon.move']);
	});

	it('counts a goal type that comes with its rule as one thing with it', () => {
		const at = learnLevelOf('check.give');
		const bank = [level(at, PLAIN, { goal: { type: 'check' } })];
		expect(ledger(bank).get(at)).toEqual(['the rule check.give']);
	});

	it('refuses a goal type first used on a review row', () => {
		const review = roleRow('review', 'chariot').id;
		const captureAll = { goal: { type: 'captureAll' } } as const;
		const bank = [level(review, PLAIN, captureAll)];
		expect([...ledgerProblems(bank)].map((p) => p.problem)).toEqual([
			'a review row is the first use of the captureAll goal',
		]);
		const before = roleRow('familiar', 'chariot').id;
		expect([...ledgerProblems([level(before, PLAIN, captureAll), ...bank])]).toEqual([]);
	});

	it('refuses a bot style first used on a boss row; line counts for nothing', () => {
		const boss = roleRow('boss', 'mate1').id;
		const bank = [level(boss, PLAIN, { bot: 'fight' })];
		expect([...ledgerProblems(bank)].map((p) => p.problem)).toEqual([
			'a boss row is the first use of the fight bot',
		]);
		expect(ledger([level(block, PLAIN, { bot: 'line' })]).get(block)).toEqual([
			'the rule chariot.block',
		]);
	});
});

it('finds no stored saga level with two new things, a first use on a review or boss, or moves past its caps', () => {
	expect([...ledgerProblems(sagaLevels), ...chapterMoveProblems(sagaLevels)]).toEqual([]);
});

// A boss is the hardest level of its chapter, and a mate boss stays within the mates its chapter teaches (R4).
describe('chapterMoveProblems: moves within the chapter caps', () => {
	const piece: MoveCaps = { rows: 3, boss: [4, 5] };
	const caps = Object.fromEntries(CURRICULUM.map((r) => [r.topic, piece])) as Record<
		Topic,
		MoveCaps
	>;
	const boss = roleRow('boss', 'chariot').id;
	const below = themeRow('chariot.bait').id;
	const found = (id: number, minMoves: number): string[] =>
		[...chapterMoveProblems([level(id, PLAIN, { minMoves })], caps)].map((p) => p.problem);

	it('refuses a boss outside its chapter range', () => {
		expect(found(boss, 6)).toEqual(["the boss needs 6 moves, its chapter's bosses 4 to 5"]);
		expect(found(boss, 3)).toEqual(["the boss needs 3 moves, its chapter's bosses 4 to 5"]);
		expect(found(boss, 4)).toEqual([]);
	});

	it('refuses a row below the boss that needs more than the cap', () => {
		expect(found(below, 4)).toEqual(["it needs 4 moves, its chapter's rows at most 3"]);
		expect(found(below, 3)).toEqual([]);
	});
});
