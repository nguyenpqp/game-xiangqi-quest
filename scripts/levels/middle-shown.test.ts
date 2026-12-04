import { describe, expect, it } from 'vitest';
import { type Goal, type Level, learnLevelOf, type RuleId } from '../../src/game/config/index.ts';
import type { MoveKey } from '../../src/game/logic/xiangqi/index.ts';
import { redPlies } from './geometry.ts';
import { MIDDLE_SHOWN } from './middle-shown.ts';

type MidRule = keyof typeof MIDDLE_SHOWN;

/** A puzzle from its start and its line, on the row that teaches `rule`. */
const puzzle = (rule: RuleId, fen: string, goal: Goal, solution: MoveKey[]): Level => {
	const minMoves = (solution.length + 1) / 2;
	return {
		id: learnLevelOf(rule),
		kind: 'puzzle',
		fen,
		goal,
		minMoves,
		moveLimit: minMoves + 1,
		bot: 'line',
		solution,
	};
};
const take = (square: number): Goal => ({ type: 'capture', square });

/** A Chariot takes a black Horse on a5; with a black Chariot on a9 the Horse is guarded. */
const LOOSE_HORSE = puzzle('mid.loose', '4k4/9/9/9/n8/9/9/9/R8/3K5 w - - 0 1', take(36), ['a1a5']);
const GUARDED_HORSE = puzzle('mid.loose', 'r3k4/9/9/9/n8/9/9/9/R8/3K5 w - - 0 1', take(36), [
	'a1a5',
]);
/** A guarded Chariot on a5: a Horse takes it and wins on the trade, a Chariot only trades even. */
const HORSE_FOR_CHARIOT = puzzle('mid.value', 'r3k4/9/9/9/r8/9/1N7/9/9/3K5 w - - 0 1', take(36), [
	'b3a5',
]);
const EVEN_TRADE = puzzle('mid.value', 'r3k4/9/9/9/r8/9/9/9/R8/3K5 w - - 0 1', take(36), ['a1a5']);
/** The Chariot checks from e7 and attacks the Horse on e5; on the miss, its check also takes a Soldier. */
const CHECK_THEN_TAKE = puzzle('mid.checkTake', '4k4/9/R8/9/4n4/9/9/9/9/3K5 w - - 0 1', take(40), [
	'a7e7',
	'e9f9',
	'e7e5',
]);
const TAKING_CHECK = puzzle('mid.checkTake', '4k4/9/R3p4/9/4n4/9/9/9/9/3K5 w - - 0 1', take(40), [
	'a7e7',
	'e9f9',
	'e7e5',
]);
/** The Horse leaves the file and the Chariot behind it checks; on the miss, a Horse steps in as a Cannon's screen. */
const CHECK: Goal = { type: 'check' };
const OPENED_FILE = puzzle('mid.discover', '4k4/9/9/9/9/9/4N4/9/4R4/3K5 w - - 0 1', CHECK, [
	'e3c4',
]);
const SCREEN_STEP = puzzle('mid.discover', '4k4/9/9/9/9/2N6/9/9/4C4/3K5 w - - 0 1', CHECK, [
	'c4e3',
]);

/** For each idea: a level whose line shows it, and the closest miss. */
const CASES: Readonly<Record<MidRule, readonly [shows: Level, not: Level]>> = {
	'mid.loose': [LOOSE_HORSE, GUARDED_HORSE],
	'mid.value': [HORSE_FOR_CHARIOT, EVEN_TRADE],
	// A check that also takes is a second gain, so it does not teach the quiet check that sets up the capture.
	'mid.checkTake': [CHECK_THEN_TAKE, TAKING_CHECK],
	'mid.discover': [OPENED_FILE, SCREEN_STEP],
};

const shows = (rule: MidRule, level: Level): boolean =>
	MIDDLE_SHOWN[rule]({ level, plies: redPlies(level), met: () => new Map(), tempting: true });

describe('MIDDLE_SHOWN: a middle-game row passes only on a line that plays its idea', () => {
	it.each(Object.keys(CASES) as MidRule[])(
		'%s holds on one level and not on its near miss',
		(rule) => {
			const [yes, no] = CASES[rule];
			expect(shows(rule, yes), `L${yes.id} shows it`).toBe(true);
			expect(shows(rule, no), `L${no.id} does not`).toBe(false);
		},
	);

	// An opened line that a black block closes, then a capture by another piece, teaches the check and not the win.
	it('shows an opened line on a capture row only when the piece that opened it takes', () => {
		const otherTakes = puzzle('mid.discover', '4k4/9/9/9/9/9/4N4/9/n3R4/3K5 w - - 0 1', take(72), [
			'e3c4',
			'e9f9',
			'e1a1',
		]);
		expect(shows('mid.discover', otherTakes)).toBe(false);
	});
});
