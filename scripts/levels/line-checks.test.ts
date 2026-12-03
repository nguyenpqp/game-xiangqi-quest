import { describe, expect, it } from 'vitest';
import {
	blackMovesAt,
	CURRICULUM,
	type Level,
	type LevelRow,
	learnLevelOf,
	type Theme,
} from '../../src/game/config/index.ts';
import { kindsAt } from '../../src/game/config/kinds-at.ts';
import { playMove, startRound } from '../../src/game/logic/round-state/index.ts';
import { type Kind, parseMoveKey } from '../../src/game/logic/xiangqi/index.ts';
import { TAUGHT_AT } from './early.ts';
import { redPlies } from './geometry.ts';
import { redTurns } from './hidden-rules.ts';
import { blackLineProblems, blackWalkProblems, captureRowProblems } from './line-checks.ts';

const rowId = (test: (row: LevelRow) => boolean, what: string): number => {
	const row = CURRICULUM.find(test);
	if (!row) throw new Error(`no row ${what}`);
	return row.id;
};
const themeId = (theme: Theme): number =>
	rowId((r) => 'theme' in r && r.theme === theme, `of theme ${theme}`);
/** The first level whose black pieces of `kind` may move. */
const movesFrom = (kind: Kind): number =>
	rowId((r) => blackMovesAt(r.id).has(kind), `where black's ${kind} moves`);

/** A puzzle of the stored bank (FEN and line copied), placed on the row that holds it. */
const bank = (id: number, fen: string, goal: Level['goal'], solution: string[]): Level => ({
	id,
	kind: 'puzzle',
	fen,
	goal,
	minMoves: (solution.length + 1) / 2,
	moveLimit: (solution.length + 3) / 2,
	bot: 'line',
	solution,
});
const at = (level: Level, id: number): Level => ({ ...level, id });
const line = (level: Level): string[] => [...blackLineProblems(level)];
const walk = (level: Level): string[] => [...blackWalkProblems(level, () => redTurns(level))];

const HORSE_GUARD = bank(
	themeId('chariot.unguarded'),
	'1R1a1k3/nn7/3P5/9/9/9/9/3K5/9/9 w - - 0 1',
	{ type: 'capture', square: 9 },
	['b9b8', 'a8b6', 'b8b6'],
);
const KEY_ON_ATTACKED = bank(
	themeId('cannon.overWall'),
	'9/4k4/9/9/9/8R/2C6/5K2B/9/6cnc w - - 0 1',
	{ type: 'capture', square: 89 },
	['c3i3', 'e8d8', 'i3i0'],
);
// Black Soldiers move before the Cannon's chapter, so these Cannon puzzles sit on the last row where they stand still.
const STILL_SOLDIERS = movesFrom('soldier') - 1;
const SOLDIER_BESIDE = bank(
	STILL_SOLDIERS,
	'9/4k4/9/9/9/9/6C2/9/5K3/1ppR5 w - - 0 1',
	{ type: 'capture', square: 82 },
	['d0d1', 'b0a0', 'g3g0', 'a0b0', 'g0b0'],
);
const SOLDIERS_ON_BACK_RANK = bank(
	STILL_SOLDIERS,
	'3k5/4a4/9/9/8P/9/9/9/5K3/1C4ppp w - - 0 1',
	{ type: 'capture', square: 89 },
	['b0b6', 'd9d8', 'b6i6', 'd8d7', 'i6i0'],
);
const SOLDIER_TAKES_HORSE = bank(
	learnLevelOf('horse.leg') + 1,
	'5k3/9/9/8N/4pn3/3Np4/9/9/5K3/9 w - - 0 1',
	{ type: 'capture', square: 41 },
	['i6h4', 'e4d4', 'h4f5'],
);
const PINNED_HORSE = bank(
	themeId('horse.legFree'),
	'3k5/4n1N2/8b/9/3n5/9/9/3KB4/9/9 w - - 0 1',
	{ type: 'capture', square: 39 },
	['g8e7', 'd9d8', 'e7d5'],
);
const KING_TAKES_HORSE = bank(
	themeId('advisor.guards'),
	'9/9/3k5/9/9/9/9/3nc4/3KA4/6B2 w - - 0 1',
	{ type: 'captureAll' },
	['g0e2', 'd7d8', 'e1d2'],
);

// SPEC §4.3: black makes no move the player has not learned, and the line hides no rule behind black's play.
describe('blackLineProblems: what black does on the stored line', () => {
	it('refuses a black kind that moves before it may: the player cannot read its move', () => {
		const moved = "black's stored line moves its horse before that kind may move";
		expect(line(HORSE_GUARD)).toContain(moved);
		expect(line(at(HORSE_GUARD, movesFrom('horse')))).not.toContain(moved);
	});

	it('refuses a black reply that captures below the Check chapter: red loses a piece on the right line', () => {
		const takes = "black's stored reply takes a red horse";
		expect(line(SOLDIER_TAKES_HORSE)).toContain(takes);
		expect(line(at(SOLDIER_TAKES_HORSE, TAUGHT_AT))).not.toContain(takes);
	});

	it('refuses a still black kind that could capture on the line, but not on its last position', () => {
		const threat = 'a black soldier that may not move yet can take a red chariot';
		expect(line(SOLDIER_BESIDE)).toContain(threat);
		expect(line(at(SOLDIER_BESIDE, movesFrom('soldier')))).not.toContain(threat);
		// Its only threat comes after the winning move, when the round is over.
		expect(
			line(SOLDIERS_ON_BACK_RANK).some((p) =>
				p.startsWith('a black soldier that may not move yet can take'),
			),
		).toBe(false);
	});

	it("refuses a red first capture that a still kind punishes: it is the beginner's first try", () => {
		const punished =
			"after red's first capture b0h0, a black soldier that may not move yet can take a red cannon";
		expect(line(SOLDIERS_ON_BACK_RANK)).toContain(punished);
		expect(line(at(SOLDIERS_ON_BACK_RANK, movesFrom('soldier')))).not.toContain(punished);
	});

	it('refuses a key move black can take and does not: the danger mark and the line disagree', () => {
		const ignored = 'black can take the cannon red just moved and the stored reply does not';
		expect(line(KEY_ON_ATTACKED)).toContain(ignored);
		expect(line(at(KEY_ON_ATTACKED, TAUGHT_AT))).not.toContain(ignored);
	});

	it('refuses a black piece that attacks red and only the untaught facing rule stops it', () => {
		const pinned = 'a black horse attacks red only the facing rule stops';
		expect(line(PINNED_HORSE)).toContain(pinned);
		expect(line(at(PINNED_HORSE, learnLevelOf('general.face')))).not.toContain(pinned);
	});
});

/** Gates of a small table: the Soldier is met on row 1, its capture row is 2, the General's capture row 3. */
const GATES = kindsAt([
	{
		id: 1,
		topic: 'chariot',
		role: 'familiar',
		meets: 'soldier',
		rules: ['chariot.move'],
		moves: 1,
	},
	{
		id: 2,
		topic: 'soldier',
		role: 'learn',
		shows: 'capture',
		rules: ['soldier.forward'],
		moves: 1,
	},
	{ id: 3, topic: 'general', role: 'learn', shows: 'capture', rules: ['general.move'], moves: 1 },
]);

/** Black's General takes the Chariot that checks it. */
const GENERAL_TAKES = bank(1, '3k5/R8/9/9/9/9/9/9/9/4K4 w - - 0 1', { type: 'captureAll' }, [
	'a8d8',
	'd9d8',
]);

describe('blackLineProblems: kinds held early and the General', () => {
	it('keeps a kind met early on its own half, where it would only step forward', () => {
		const away = "a black soldier that may not move yet starts on red's half";
		expect([...blackLineProblems(at(SOLDIERS_ON_BACK_RANK, 1), GATES)]).toContain(away);
		const home = {
			...SOLDIERS_ON_BACK_RANK,
			id: 1,
			fen: '3k5/4a4/ppp6/9/8P/9/9/9/5K3/1C7 w - - 0 1',
		};
		expect([...blackLineProblems(home, GATES)]).not.toContain(away);
	});

	it("refuses a black General's capture before the General's capture row", () => {
		const level = GENERAL_TAKES;
		const early = "black's General captures before L3";
		expect([...blackLineProblems(level, GATES)]).toContain(early);
		expect([...blackLineProblems(at(level, 3), GATES)]).not.toContain(early);
	});
});

describe('blackWalkProblems: what the bot does on red fastest play', () => {
	it("refuses the bot's General capture before the General's capture row", () => {
		const level = GENERAL_TAKES;
		const turnsOf = (id: number) => {
			const start = startRound({ ...level, id });
			const red = playMove(start, parseMoveKey('a8d8'));
			return () => ({ turns: [start, playMove(red, parseMoveKey('d9d8'))], problems: [] });
		};
		const early = "the bot's General captures before L3";
		expect([...blackWalkProblems(level, turnsOf(1), GATES)]).toContain(early);
		expect([...blackWalkProblems(at(level, 3), turnsOf(3), GATES)]).not.toContain(early);
	});

	it("refuses red's General a capture that only the untaught facing rule forbids", () => {
		const refused = "red's General cannot take a black horse: the facing rule refuses it";
		expect(walk(KING_TAKES_HORSE)).toContain(refused);
		expect(walk(at(KING_TAKES_HORSE, learnLevelOf('general.face')))).not.toContain(refused);
	});

	it('refuses a bot reply by a kind that may not move yet', () => {
		const moved = "the bot moves black's horse before that kind may move";
		expect(walk(HORSE_GUARD)).toContain(moved);
		expect(walk(at(HORSE_GUARD, movesFrom('horse')))).not.toContain(moved);
	});
});

const soldierRow = (id: number, shows?: 'capture'): LevelRow =>
	shows
		? { id, topic: 'soldier', role: 'learn', shows, rules: ['soldier.forward'], moves: 1 }
		: { id, topic: 'soldier', role: 'learn', rules: ['soldier.forward'], moves: 1 };
const soldierStep = (fen: string) => redPlies(bank(1, fen, { type: 'captureAll' }, ['e4e5']));

describe('captureRowProblems: a capture comes on its own row', () => {
	const takes = soldierStep('3k5/9/9/9/4p4/4P4/9/9/9/4K4 w - - 0 1');
	const quiet = soldierStep('3k5/9/9/9/9/4P4/9/9/9/4K4 w - - 0 1');
	const problems = (id: number, plies: typeof takes, shows?: 'capture') => [
		...captureRowProblems(soldierRow(id, shows), plies, GATES),
	];

	it('refuses a capture before the kind captures on its row, and a move row with no quiet move', () => {
		expect(problems(1, takes)).toEqual([
			"red's soldier captures before its capture row L2",
			'its move row has no quiet soldier move',
			"red's soldier captures on its move row",
		]);
		expect(problems(1, quiet)).toEqual([]);
	});

	it('refuses a capture on a move row that comes after the capture row', () => {
		expect(problems(3, takes)).toContain("red's soldier captures on its move row");
	});

	it('refuses a capture row whose kind never captures', () => {
		expect(problems(2, quiet, 'capture')).toEqual(['its capture row has no soldier capture']);
		expect(problems(2, takes, 'capture')).toEqual([]);
	});
});
