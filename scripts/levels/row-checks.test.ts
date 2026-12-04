import { describe, expect, it } from 'vitest';
import {
	CURRICULUM,
	endlessLevels,
	type Level,
	type LevelRow,
	learnLevelOf,
} from '../../src/game/config/index.ts';
import { applyMove, parseFen, parseMoveKey } from '../../src/game/logic/xiangqi/index.ts';
import { isFairStart } from './board.ts';
import { endsAsTaught } from './build.ts';
import { botChecksAfterFirstMove } from './early.ts';
import { mateEndOf, rowProblems, startsInCheck } from './row-checks.ts';

const problemsAt = (level: Level, id: number): string[] => [...rowProblems({ ...level, id })];

/** The level of a chapter's row of one role, so a test names the row it needs and not its number. */
const idOf = (role: LevelRow['role'], topic: LevelRow['topic']): number => {
	const row = CURRICULUM.find((r) => r.role === role && r.topic === topic);
	if (!row) throw new Error(`no ${role} row in the ${topic} chapter`);
	return row.id;
};

/** v2 level 3: the Horse steps aside so the Chariot can take. */
const CHARIOT_AND_HORSE: Level = {
	id: 3,
	kind: 'puzzle',
	fen: '9/9/3k5/9/9/R8/N8/p8/9/5K3 w - - 0 1',
	goal: { type: 'capture', square: 63 },
	moveLimit: 3,
	minMoves: 2,
	bot: 'line',
	solution: ['a3c4', 'a2a1', 'a4a1'],
};

/** v2 level 67: a Chariot check in one. */
const CHARIOT_CHECK: Level = {
	id: 67,
	kind: 'puzzle',
	fen: '9/3ka4/5R3/P8/6b2/9/9/5K1c1/9/9 w - - 0 1',
	goal: { type: 'check' },
	moveLimit: 2,
	minMoves: 1,
	bot: 'line',
	solution: ['f7d7'],
};

/** v2 level 7 before the check-free rule: the bot checks after c3c9. */
const BOT_CHECKS: Level = {
	id: 7,
	kind: 'puzzle',
	fen: '9/4a4/3k5/9/9/5r3/2R6/9/4K4/6B2 w - - 0 1',
	goal: { type: 'reach', square: 23 },
	moveLimit: 4,
	minMoves: 2,
	bot: 'line',
	solution: ['c3c7', 'd7d8', 'c7f7'],
};

/** v2 level 66, the General boss: late on the stored line a black Soldier steps beside the red General. */
const LATE_BOT_CHECK: Level = {
	id: 66,
	kind: 'boss',
	fen: '6R2/5k3/9/9/9/9/6p2/6p2/4K3N/9 w - - 0 1',
	goal: { type: 'captureAll' },
	moveLimit: 7,
	minMoves: 5,
	bot: 'flee',
	solution: ['i1g2', 'g3f3', 'g9g4', 'f3f2', 'g2f4', 'f8f7', 'g4g2', 'f2e2', 'e1e2'],
};

// SPEC §4: a beginner never meets a piece, a goal or a check before the level that teaches it.
describe('rowProblems: the gates of taught before met', () => {
	it('refuses a red piece before the level that teaches its move', () => {
		const early = 'red moves a horse before horse.move is taught';
		expect(problemsAt(CHARIOT_AND_HORSE, learnLevelOf('horse.move') - 1)).toContain(early);
		expect(problemsAt(CHARIOT_AND_HORSE, learnLevelOf('horse.move'))).not.toContain(early);
	});

	it('refuses a check goal before the level that teaches check', () => {
		const early = 'the check goal comes before check.give is taught';
		expect(problemsAt(CHARIOT_CHECK, learnLevelOf('check.give') - 1)).toContain(early);
		expect(problemsAt(CHARIOT_CHECK, learnLevelOf('check.give'))).not.toContain(early);
	});

	it('refuses a bot check before the level that teaches the way out, not only before check', () => {
		const early = 'the bot checks red before check.escape is taught';
		expect(problemsAt(BOT_CHECKS, learnLevelOf('check.give'))).toContain(early);
		expect(problemsAt(BOT_CHECKS, learnLevelOf('check.escape'))).not.toContain(early);
	});

	it('refuses a bot check anywhere on the fastest play, not only after the first red move', () => {
		const early = 'the bot checks red before check.escape is taught';
		expect(botChecksAfterFirstMove(LATE_BOT_CHECK)).toBe(false);
		expect(problemsAt(LATE_BOT_CHECK, idOf('boss', 'general'))).toContain(early);
	});

	it('finds nothing to say about an endless level, which has no row', () => {
		expect(problemsAt(BOT_CHECKS, (endlessLevels[0] as Level).id)).toEqual([]);
	});
});

/** v3 level 33, the Horse review: the Horse goes c5, b7, then back to c5 to chase the fleeing Soldier. */
const HORSE_RETURNS: Level = {
	id: 33,
	kind: 'puzzle',
	fen: '9/9/4k4/4N4/p1cP4P/pp7/9/9/5K3/9 w - - 0 1',
	goal: { type: 'capture', square: 36 },
	moveLimit: 5,
	minMoves: 4,
	bot: 'line',
	solution: ['e6c5', 'a4a3', 'c5b7', 'a5a4', 'b7c5', 'a3a2', 'c5a4'],
};

// A beginner and the Hint read a piece that walks back to where it stood as an aimless move, even when the
// solver proves it the fastest win. A puzzle level must show a plan that only goes forward.
describe('rowProblems: a line that goes somewhere', () => {
	const retrace = "red's horse goes back to a square it left";

	it('refuses a red piece that returns to a square it left, on a review row and a learn row alike', () => {
		expect(problemsAt(HORSE_RETURNS, idOf('review', 'horse'))).toContain(retrace);
		expect(problemsAt(HORSE_RETURNS, learnLevelOf('horse.move'))).toContain(retrace);
	});

	it('leaves a boss out: it is a hunt against a bot that flees, not one stored plan', () => {
		expect(problemsAt(HORSE_RETURNS, idOf('boss', 'horse'))).not.toContain(retrace);
	});
});

describe('the starts and ends a row asks for', () => {
	it('lets red start in check only on the rows that teach the way out', () => {
		const inCheck = parseFen('3k5/9/9/9/4r4/9/9/9/9/4K4 w - - 0 1');
		const escape = learnLevelOf('check.escape');
		expect(startsInCheck(escape)).toBe(true);
		expect(startsInCheck(escape - 1)).toBe(false);
		expect(isFairStart(inCheck, startsInCheck(escape))).toBe(true);
		expect(isFairStart(inCheck)).toBe(false);
	});

	it('wins by stalemate only on the rows that teach a win with no moves left', () => {
		const stalemate = applyMove(
			parseFen('3k5/9/9/9/9/9/9/9/R8/4K4 w - - 0 1'),
			parseMoveKey('a1a8'),
		).position;
		const noMoves = learnLevelOf('mate.noMoves');
		expect(mateEndOf(noMoves)).toBe('stalemate');
		expect(mateEndOf(learnLevelOf('mate.one'))).toBe('checkmate');
		expect(endsAsTaught({ type: 'mate' }, stalemate, mateEndOf(noMoves))).toBe(true);
		expect(endsAsTaught({ type: 'mate' }, stalemate)).toBe(false);
	});
});

/** A familiar row of `cannon.move` of the first v3 bank, but the Cannon jumps its own Advisor to capture. */
const CANNON_CAPTURES_EARLY: Level = {
	id: learnLevelOf('cannon.move') + 1,
	kind: 'puzzle',
	fen: '3a5/5k3/9/9/9/9/9/1c1AB4/4K4/2BC5 w - - 0 1',
	goal: { type: 'reach', square: 12 },
	moveLimit: 4,
	minMoves: 2,
	bot: 'line',
	solution: ['d0d9', 'b2a2', 'd9d8'],
};

// The player meets a Cannon capture first on its learn row. A level before it must win by quiet moves.
describe('rowProblems: a rule the stored line shows before its learn row', () => {
	const early = 'it shows cannon.screen before it is taught';

	it('refuses a Cannon capture on the line before cannon.screen is taught', () => {
		expect(problemsAt(CANNON_CAPTURES_EARLY, learnLevelOf('cannon.screen') - 1)).toContain(early);
		expect(problemsAt(CANNON_CAPTURES_EARLY, learnLevelOf('cannon.screen'))).not.toContain(early);
	});

	it('accepts the level whose Cannon wins by quiet moves, its black twin still on its start point', () => {
		const quiet: Level = {
			...CANNON_CAPTURES_EARLY,
			fen: '9/5k3/1c7/9/9/9/9/6C2/4K4/9 w - - 0 1',
			goal: { type: 'reach', square: 30 },
			solution: ['g2d2', 'f8f9', 'd2d6'],
		};
		expect([...rowProblems(quiet)]).toEqual([]);
	});
});
