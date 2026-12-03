import { describe, expect, it } from 'vitest';
import { type Level, learnLevelOf, type RuleId } from '../../src/game/config/index.ts';
import { STILL_SOLDIER_LEVEL, STILL_SOLDIERS } from '../../src/game/logic/bot/fixtures.ts';
import {
	type MoveKey,
	parseFen,
	parseMoveKey,
	refusalOf,
	type Square,
} from '../../src/game/logic/xiangqi/index.ts';
import { earlyRules, metRules, redTurns } from './hidden-rules.ts';
import { rowProblems } from './row-checks.ts';
import { SHOWN } from './rules-shown.ts';
import { problemsOf } from './verify.ts';

/** A Cannon level as the user met it: after g5e4 e7d7 the Cannon on d4 may not leave the file, and nothing said why. */
const OLD_PINNED_CANNON: Level = {
	id: learnLevelOf('cannon.screen'),
	kind: 'puzzle',
	fen: '9/9/4k3b/2P6/6N2/3C2p2/9/9/3K5/9 w - - 0 1',
	goal: { type: 'capture', square: 51 },
	moveLimit: 4,
	minMoves: 3,
	bot: 'line',
	solution: ['g5e4', 'e7d7', 'd1e1', 'd7d8', 'd4g4'],
};

// The user asked that a beginner never meet a rule before the level that teaches it, and that this level be easy.
describe('rules taught before they are met', () => {
	it('flags the old Cannon level, whose line pins the Cannon by the facing Generals in the Cannon chapter', () => {
		expect(earlyRules(OLD_PINNED_CANNON).get('facing')).toBe('general.face');
	});

	it('makes verify reject it, so a regenerated bank cannot bring it back', () => {
		expect(problemsOf(OLD_PINNED_CANNON).some((p) => p.includes('meets the facing rule'))).toBe(
			true,
		);
	});
});

/** A one-move capture of `target` by `key`, on the learn row of `rule`. */
const oneTake = (rule: RuleId, fen: string, target: Square, key: string): Level => ({
	id: learnLevelOf(rule),
	kind: 'puzzle',
	fen,
	goal: { type: 'capture', square: target },
	moveLimit: 2,
	minMoves: 1,
	bot: 'line',
	solution: [key],
});

/** The Elephant on c4 may not cross to the target on e6; the Chariot takes it. */
const RIVER_UNMOVED = oneTake(
	'elephant.river',
	'3k5/9/9/4p4/9/2B6/9/9/4R4/5K3 w - - 0 1',
	31,
	'e1e6',
);
/** The target stands beside the red General on the black General's file; the Advisor takes it. */
const FACING_UNMOVED = oneTake('general.face', '3k5/9/9/9/9/9/9/4A4/3nK4/9 w - - 0 1', 75, 'e2d1');
/** The Soldier on e3 may not step sideways onto the target on d3; the Chariot takes it. */
const SIDEWAYS_AT_GOAL = oneTake(
	'soldier.forward',
	'3k5/9/9/9/9/9/R2pP4/9/9/5K3 w - - 0 1',
	57,
	'a3d3',
);
/** The Soldier on e6 may not step back onto the target on e5; the Chariot takes it. */
const BACK_AT_GOAL = oneTake(
	'soldier.sideways',
	'3k5/9/9/4P4/R3p4/9/9/9/9/5K3 w - - 0 1',
	40,
	'a5e5',
);
const refusedAt = (level: Level, from: string, to: string): string | null =>
	refusalOf(parseFen(level.fen), parseMoveKey(`${from}${to}` as MoveKey));

// The plan's L57 and L77 teach a refusal in its goal form: the refused piece never moves, another takes the target.
describe('a refusal aimed at the goal by a piece the line never moves', () => {
	it('shows elephant.river when the Elephant is refused the target and the Chariot takes it', () => {
		expect(refusedAt(RIVER_UNMOVED, 'c4', 'e6')).toBe('river');
		expect(metRules(RIVER_UNMOVED).get('river')).toBe(true);
	});

	it('shows general.face when the General is refused the target and the Advisor takes it', () => {
		expect(refusedAt(FACING_UNMOVED, 'e1', 'd1')).toBe('facing');
		expect(metRules(FACING_UNMOVED).get('facing:general')).toBe(true);
		const showing = { level: FACING_UNMOVED, plies: [], met: () => metRules(FACING_UNMOVED) };
		expect(SHOWN['general.face']({ ...showing, tempting: true })).toBe(true);
	});

	it('still ignores an unmoved piece refused off the goal: every board has one', () => {
		expect(refusedAt(SIDEWAYS_AT_GOAL, 'e3', 'e2')).toBe('soldierBack');
		expect(metRules(SIDEWAYS_AT_GOAL).has('soldierBack')).toBe(false);
	});
});

// A Soldier that may not step sideways onto the target tempts the player to try it before the row that teaches why.
describe('a Soldier step aimed at the goal', () => {
	it.each([
		[SIDEWAYS_AT_GOAL, 'e3', 'd3', 'soldierSideways', 'soldier.sideways'],
		[BACK_AT_GOAL, 'e6', 'e5', 'soldierBack', 'soldier.noBack'],
	] as const)('is early before the row that teaches it (%#)', (level, from, to, rule, gate) => {
		expect(refusedAt(level, from, to)).toBe(rule);
		expect(earlyRules(level).get(rule)).toBe(gate);
		expect(earlyRules({ ...level, id: learnLevelOf(gate) }).has(rule)).toBe(false);
	});
});

// Red's fastest play is proven against the bot's replies; a stored reply outside them leaves red no proven win.
describe('redTurns: the bot stays inside the proof', () => {
	const soldiers = (solution: string[]): Level => ({
		id: STILL_SOLDIER_LEVEL,
		kind: 'puzzle',
		fen: STILL_SOLDIERS,
		goal: { type: 'captureAll' },
		moveLimit: 3,
		minMoves: 2,
		bot: 'line',
		solution,
	});
	const leaves = 'the bot leaves the proof: a6a5 after i6e6';

	it('flags a stored reply that steps a still Soldier out of reach, and rowProblems reports it', () => {
		const level = soldiers(['i6e6', 'a6a5', 'e6e5']);
		expect(redTurns(level).problems).toEqual([leaves]);
		expect([...rowProblems(level)]).toContain(leaves);
	});

	it('passes the line where the General steps and the Soldiers stand still', () => {
		expect(redTurns(soldiers(['i6e6', 'd9d8', 'e6a6'])).problems).toEqual([]);
	});
});
