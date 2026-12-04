import { describe, expect, it } from 'vitest';
import {
	type Goal,
	type Level,
	learnLevelOf,
	RULES,
	type RuleId,
} from '../../src/game/config/index.ts';
import { type MoveKey, START_FEN } from '../../src/game/logic/xiangqi/index.ts';
import { redPlies } from './geometry.ts';
import { metRules } from './hidden-rules.ts';
import { SHOWN } from './rules-shown.ts';

/** A puzzle from its start and its line, on the row that teaches `rule`, so it sits on the same side of every gate. */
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
const reach = (square: number): Goal => ({ type: 'reach', square });

const CHARIOT_TAKES = puzzle('chariot.capture', '9/4k4/9/9/9/9/9/9/c2R5/5K3 w - - 0 1', take(72), [
	'd1a1',
]);
const BLOCKED_CHARIOT = puzzle('chariot.block', '9/9/3k5/9/9/R8/N8/p8/9/5K3 w - - 0 1', take(63), [
	'a3c4',
	'a2a1',
	'a4a1',
]);
const CANNON_SLIDES = puzzle('cannon.move', '9/5k3/9/9/9/9/9/7C1/3K5/1p1N5 w - - 0 1', take(82), [
	'h2h0',
	'b0a0',
	'h0a0',
]);
const CANNON_ONLY_TAKES = puzzle(
	'cannon.screen',
	'4k4/9/5P3/9/9/9/9/3K5/2CcN2p1/p8 w - - 0 1',
	take(79),
	['e1g2', 'd1d0', 'd2d1', 'a0b0', 'c1h1'],
);
const HOBBLED_HORSE = puzzle('horse.leg', '5k3/1N7/1P1a5/2p6/6P2/9/9/9/4K4/9 w - - 0 1', take(29), [
	'b8d7',
	'c6c5',
	'd7c5',
]);
const SOLDIER_TURNS = puzzle(
	'soldier.noBack',
	'3a1P3/9/5k3/p8/2Pn5/P8/9/9/9/4K4 w - - 0 1',
	take(27),
	['c5b5', 'd5b4', 'a4a5', 'a6a5', 'b5a5'],
);
const ELEPHANT_EYE = puzzle(
	'elephant.eye',
	'9/3k5/4b4/9/9/9/5c3/4B4/9/4K1B2 w - - 0 1',
	reach(51),
	['g0i2', 'd8d7', 'i2g4'],
);
const ELEPHANT_RIVER = puzzle(
	'elephant.river',
	'9/5k3/5a2P/p8/9/2B6/9/9/9/5K3 w - - 0 1',
	reach(83),
	['c4a2', 'a6a5', 'a2c0'],
);
/** Taking the Cannon beside it would put the red General on the black General's open file. */
const GENERAL_FACES = puzzle('general.face', '3k5/9/9/9/9/9/9/9/3cK4/9 w - - 0 1', reach(67), [
	'e1e2',
]);
/** The refusals in goal form: the refused move aims at the marked piece, and another piece takes it. */
const SOLDIER_BACK_AT_GOAL = puzzle(
	'soldier.noBack',
	'4k4/9/9/2P6/1Pn6/9/9/9/9/4K4 w - - 0 1',
	take(38),
	['b5c5'],
);
const RIVER_AT_GOAL = puzzle(
	'elephant.river',
	'5k3/9/9/4p4/9/2B6/9/4B4/9/3KR4 w - - 0 1',
	take(31),
	['e2g4', 'f9f8', 'e0e6'],
);
const FACING_AT_GOAL = puzzle('general.face', '4k4/9/9/9/9/n1P1C4/9/9/9/R3K4 w - - 0 1', take(45), [
	'a0a4',
]);
const ADVISOR_TAKES = puzzle('advisor.move', '4k4/9/9/9/9/9/9/9/3KA4/2B2p3 w - - 0 1', take(86), [
	'e1f0',
]);
const CHARIOT_CHECKS = puzzle(
	'check.give',
	'9/3ka4/5R3/P8/6b2/9/9/5K1c1/9/9 w - - 0 1',
	{ type: 'check' },
	['f7d7'],
);
/** The black Horse checks red after its first move: red's captures are refused then, but nothing is pinned. */
const HORSE_CHECKS = puzzle(
	'check.escape',
	'3ak3C/9/5a3/9/5P2R/5n3/9/9/5N3/5K3 w - - 0 1',
	{ type: 'check' },
	['i5g5', 'f4e2', 'f0e0', 'd9e8', 'g5g9'],
);
/** The black Chariot pins the red Horse to its General: the Horse may not take the Cannon, so the Chariot does. */
const PINNED_HORSE = puzzle('check.pin', '5k3/9/9/p2r5/9/4c4/9/3NR4/3KA4/9 w - - 0 1', take(49), [
	'e2e4',
]);
const HORSE_CANNON_MATE = puzzle(
	'mate.horseCannon',
	'2P1k1N2/7C1/9/9/7n1/9/9/9/3K5/9 w - - 0 1',
	{ type: 'mate' },
	['h8h9'],
);
const DOUBLE_CHARIOT_MATE = puzzle(
	'mate.doubleChariot',
	'5a3/4k1P2/b2R5/9/6R2/9/9/9/1c7/5K3 w - - 0 1',
	{ type: 'mate' },
	['g5e5'],
);
const DOUBLE_CANNON_MATE = puzzle(
	'mate.doubleCannon',
	'9/3k5/9/9/5C3/3C5/9/3p5/9/4K4 w - - 0 1',
	{ type: 'mate' },
	['f5d5'],
);
/** No v2 level ends on a stalemate: the Chariot shuts the last square while the facing Generals hold the other. */
const STALEMATE = puzzle('mate.noMoves', '3k5/9/9/9/9/9/9/9/R8/4K4 w - - 0 1', { type: 'mate' }, [
	'a1a8',
]);

/** The standard start: the Cannon and the Elephant both reach the middle file's e2. */
const CENTRAL_CANNON = puzzle('open.cannon', START_FEN, reach(67), ['h2e2']);
const ELEPHANT_TO_MIDDLE = puzzle('open.cannon', START_FEN, reach(67), ['g0e2']);
/** Both Cannons on the middle file: the Horse comes up to g2, or the Cannon steps back there. */
const FACING_CANNONS = 'rnbakabnr/9/1c2c4/p1p1p1p1p/9/9/P1P1P1P1P/1C2C4/9/RNBAKABNR w - - 0 1';
const HORSE_UP = puzzle('open.horse', FACING_CANNONS, reach(69), ['h0g2']);
const CANNON_BACK = puzzle('open.horse', FACING_CANNONS, reach(69), ['e2g2']);
/** The Horse left h0: the Chariot steps out to it, or the Horse goes back. */
const HORSE_LEFT = 'rnbakabr1/9/1c4nc1/p1p1p1p1p/9/9/P1P1P1P1P/1C2C1N2/9/RNBAKAB1R w - - 0 1';
const CHARIOT_OUT = puzzle('open.chariot', HORSE_LEFT, reach(88), ['i0h0']);
const HORSE_BACK = puzzle('open.chariot', HORSE_LEFT, reach(88), ['g2h0']);
const CHARIOT_LIFT = puzzle('open.chariot', HORSE_LEFT, reach(80), ['i0i1']);
/** Black's central Cannon checks: an Advisor blocks on e1, or a Cannon on e2. */
const MIDDLE_CHECK = 'rnbakabnr/9/1c2c4/p1p3p1p/4p4/9/P1P3P1P/1C5C1/9/RNBAKABNR w - - 0 1';
const ADVISOR_GUARDS = puzzle('open.guard', MIDDLE_CHECK, reach(76), ['d0e1']);
const CANNON_GUARDS = puzzle('open.guard', MIDDLE_CHECK, reach(67), ['h2e2']);

/** The middle-game ideas have their cases in middle-shown.test.ts. */
type OldRule = Exclude<RuleId, `mid.${string}`>;

/** For each rule: a level that shows it, and a level that does not, the closest miss where one exists. */
const CASES: Readonly<Record<OldRule, readonly [shows: Level, not: Level]>> = {
	'chariot.move': [CHARIOT_TAKES, CANNON_SLIDES],
	// A check with no capture moves the Chariot but does not show its capture.
	'chariot.capture': [CHARIOT_TAKES, CHARIOT_CHECKS],
	'chariot.block': [BLOCKED_CHARIOT, CHARIOT_TAKES],
	// A Cannon that only captures shows its screen, not its slide.
	'cannon.move': [CANNON_SLIDES, CANNON_ONLY_TAKES],
	'cannon.screen': [CANNON_ONLY_TAKES, HORSE_CANNON_MATE],
	'horse.move': [BLOCKED_CHARIOT, CHARIOT_TAKES],
	// BLOCKED_CHARIOT's Horse meets a blocked leg only where no capture lies: not the rule's tempting form.
	'horse.leg': [HOBBLED_HORSE, BLOCKED_CHARIOT],
	'soldier.forward': [SOLDIER_TURNS, CHARIOT_TAKES],
	'soldier.sideways': [SOLDIER_TURNS, CHARIOT_TAKES],
	'soldier.noBack': [SOLDIER_BACK_AT_GOAL, CHARIOT_TAKES],
	'elephant.move': [ELEPHANT_EYE, CHARIOT_TAKES],
	'elephant.eye': [ELEPHANT_EYE, ELEPHANT_RIVER],
	'elephant.river': [RIVER_AT_GOAL, ELEPHANT_EYE],
	'advisor.move': [ADVISOR_TAKES, CHARIOT_TAKES],
	'general.move': [CANNON_ONLY_TAKES, CHARIOT_TAKES],
	'general.face': [FACING_AT_GOAL, BLOCKED_CHARIOT],
	'check.give': [CHARIOT_CHECKS, CHARIOT_TAKES],
	// CANNON_ONLY_TAKES meets self-check only on a move that takes nothing.
	'check.pin': [PINNED_HORSE, CANNON_ONLY_TAKES],
	'check.escape': [HORSE_CHECKS, CHARIOT_CHECKS],
	'mate.one': [DOUBLE_CHARIOT_MATE, STALEMATE],
	'mate.noMoves': [STALEMATE, DOUBLE_CHARIOT_MATE],
	'mate.doubleChariot': [DOUBLE_CHARIOT_MATE, DOUBLE_CANNON_MATE],
	'mate.horseCannon': [HORSE_CANNON_MATE, DOUBLE_CHARIOT_MATE],
	'mate.doubleCannon': [DOUBLE_CANNON_MATE, HORSE_CANNON_MATE],
	// An idea names the piece: the same point reached by another piece does not show it.
	'open.cannon': [CENTRAL_CANNON, ELEPHANT_TO_MIDDLE],
	'open.horse': [HORSE_UP, CANNON_BACK],
	'open.chariot': [CHARIOT_OUT, HORSE_BACK],
	// A Cannon that blocks shows the central Cannon, not the guard of an Advisor or an Elephant.
	'open.guard': [ADVISOR_GUARDS, CANNON_GUARDS],
};

const shows = (rule: RuleId, level: Level, tempting = true): boolean =>
	SHOWN[rule]({ level, plies: redPlies(level), met: () => metRules(level), tempting });

describe('SHOWN: a curriculum row passes only on a level that plays its rules', () => {
	it.each(RULES.map((r) => r.id).filter((id): id is OldRule => !id.startsWith('mid.')))(
		'%s holds on one level and not on its near miss',
		(rule) => {
			const [yes, no] = CASES[rule];
			expect(shows(rule, yes), `L${yes.id} shows it`).toBe(true);
			expect(shows(rule, no), `L${no.id} does not`).toBe(false);
		},
	);

	it('shows Chariot out early only on the step onto the open file', () => {
		expect(shows('open.chariot', CHARIOT_LIFT)).toBe(false);
	});

	it('takes a refusal met with nothing to gain on a combine row, not on a learn row', () => {
		expect(shows('horse.leg', BLOCKED_CHARIOT, true)).toBe(false);
		expect(shows('horse.leg', BLOCKED_CHARIOT, false)).toBe(true);
	});

	// The learn levels of v3 met these rules on a side capture: the player won and never saw the rule.
	it.each([
		['soldier.noBack', SOLDIER_TURNS],
		['elephant.river', ELEPHANT_RIVER],
		['general.face', GENERAL_FACES],
	] as const)('takes %s met off the goal on a combine row, not on a learn row', (rule, level) => {
		expect(shows(rule, level, true)).toBe(false);
		expect(shows(rule, level, false)).toBe(true);
	});

	it("takes black's General kept off a file as the facing rule on a combine row, not on a learn row", () => {
		expect(shows('general.face', CHARIOT_TAKES, true)).toBe(false);
		expect(shows('general.face', CHARIOT_TAKES, false)).toBe(true);
	});

	it('takes no pin from a capture refused only because red is in check', () => {
		expect(metRules(HORSE_CHECKS).has('selfCheck')).toBe(false);
		expect(shows('check.pin', HORSE_CHECKS)).toBe(false);
	});

	it("counts a Chariot's blocked square only when a capture lies past it, since every board blocks one", () => {
		expect(metRules(BLOCKED_CHARIOT).get('blocked')).toBe(true);
		expect(metRules(CHARIOT_TAKES).has('blocked')).toBe(false);
	});
});
