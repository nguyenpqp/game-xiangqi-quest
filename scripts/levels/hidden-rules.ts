import { type Goal, type Level, learnLevelOf, type RuleId } from '../../src/game/config/index.ts';
import { chooseMoveSync, repliesAt } from '../../src/game/logic/bot/index.ts';
import {
	playMove,
	type RoundState,
	startRound,
	verdict,
} from '../../src/game/logic/round-state/index.ts';
import {
	inCheck,
	type Kind,
	type Piece,
	parseMoveKey,
	type Refusal,
	refusalOf,
	SQUARES,
	toFen,
} from '../../src/game/logic/xiangqi/index.ts';
import { checkFree, TAUGHT_AT } from './early.ts';
import { redKinds, squaresOf } from './geometry.ts';
import { Solver } from './solver.ts';

/**
 * The rules a red move can be refused by that the board does not show, each with the Rulebook rule that teaches
 * it. A pin (`facing`, `selfCheck`) can stop any red piece; the General's own steps onto an open file or an
 * attacked point count apart, as `:general`. The attacked-point step has no gate (null): its tip names the rule
 * when the player taps it.
 */
const REFUSAL_RULE = {
	facing: 'general.face',
	'facing:general': 'general.face',
	selfCheck: 'check.pin',
	'selfCheck:general': null,
	horseLeg: 'horse.leg',
	elephantEye: 'elephant.eye',
	river: 'elephant.river',
	'palace:advisor': 'advisor.move',
	'palace:general': 'general.move',
	// Each Soldier meets both on its first level; only a step aimed at the goal waits for its own row (AIMED_RULE).
	soldierSideways: 'soldier.forward',
	soldierBack: 'soldier.forward',
	cannonScreen: 'cannon.screen',
	cannonJump: 'cannon.move',
	blocked: 'chariot.block',
} as const satisfies Record<string, RuleId | null>;

export type Rule = keyof typeof REFUSAL_RULE;

/** Pins stop any red piece, so the line need not move the pinned kind for them to count. */
const PINS: ReadonlySet<Rule> = new Set(['facing', 'selfCheck']);

/** A Soldier step refused while it aims at the goal tempts the player until the row that teaches that step. */
const AIMED_RULE: Readonly<Partial<Record<Rule, RuleId>>> = {
	soldierSideways: 'soldier.sideways',
	soldierBack: 'soldier.noBack',
};

/** No refusal is early from this level on. */
export const LAST_GATE = Math.max(
	...[...Object.values(REFUSAL_RULE), ...Object.values(AIMED_RULE)]
		.filter((rule) => rule !== null)
		.map(learnLevelOf),
);

/** Red's fastest play (`redTurns`), and each bot reply after which red can no longer win in the moves left. */
export interface RedWalk {
	turns: RoundState[];
	problems: string[];
}

/**
 * Every red-to-move state of a round where red plays a fastest win, as three stars count it (with
 * no check before check is taught): the stored line, and the level's bot's answer, seeded as the
 * board scene seeds it, to every other fastest move. The solver proved the win against the bot's
 * replies, so a reply that leaves red no win in the moves left is a problem.
 */
export function redTurns(level: Level): RedWalk {
	const replies = repliesAt(level.id);
	const solvers = new Map<string, Solver>();
	const solverOf = (goal: Goal): Solver => {
		const key = JSON.stringify(goal);
		let solver = solvers.get(key);
		if (!solver) {
			const filter = level.id < TAUGHT_AT ? checkFree : undefined;
			solver = new Solver(goal, replies, Number.POSITIVE_INFINITY, filter);
			solvers.set(key, solver);
		}
		return solver;
	};
	const seen = new Set<string>();
	const turns: RoundState[] = [];
	const problems: string[] = [];
	const walk = (state: RoundState, left: number): void => {
		const key = `${left}|${JSON.stringify(state.goal)}|${toFen(state.position)}`;
		if (seen.has(key)) return;
		seen.add(key);
		turns.push(state);
		const reds = solverOf(state.goal).winningMoves(state.position, left);
		const reply = state.history.at(-1);
		if (reds.length === 0 && reply)
			problems.push(
				`the bot leaves the proof: ${reply} after ${state.history.slice(0, -1).join(' ')}`,
			);
		for (const red of reds) {
			const after = playMove(state, parseMoveKey(red));
			if (verdict(after) !== null) continue;
			const seed = level.id + after.history.length;
			const answer = chooseMoveSync(level, after.position, after.history, { seed });
			walk(playMove(after, answer), left - 1);
		}
	};
	walk(startRound(level), level.minMoves);
	return { turns, problems };
}

/** The rule a red piece of `kind` meets when `refusal` stops it, or null when the board shows it. */
function ruleOf(refusal: Refusal, kind: Kind): Rule | null {
	if (refusal === 'shape' || refusal === 'ownPiece') return null;
	if (refusal === 'facing' || refusal === 'selfCheck')
		return kind === 'general' ? `${refusal}:general` : refusal;
	if (refusal === 'palace') return kind === 'advisor' ? 'palace:advisor' : 'palace:general';
	return refusal;
}

/**
 * The rules `level`'s fastest play (`redTurns`) meets, each with whether a refused move aims at the goal: the
 * goal square, or the marked piece, or any black piece when the goal marks none. A beginner tries that move.
 * A piece rule or a General's step counts off the goal only for a kind the line moves.
 */
export function metRules(
	level: Level,
	turns: readonly RoundState[] = redTurns(level).turns,
): Map<Rule, boolean> {
	const moved = redKinds(level);
	const met = new Map<Rule, boolean>();
	for (const { position, goal } of turns) {
		const star = goal.type === 'reach' || goal.type === 'capture' ? goal.square : -1;
		// In check, every move that does not answer it is refused as selfCheck: no pin is met there.
		const checked = inCheck(position, 'red');
		for (const from of squaresOf(position.board, 'red')) {
			const kind = (position.board[from] as Piece).kind;
			for (let to = 0; to < SQUARES; to++) {
				if (to === from) continue;
				const why = refusalOf(position, { from, to });
				const rule = why && ruleOf(why, kind);
				if (!rule || (rule === 'selfCheck' && checked)) continue;
				const takes = position.board[to]?.side === 'black';
				// Every square past a piece is refused: only a blocked capture or goal is the rule met.
				if (rule === 'blocked' && !takes && to !== star) continue;
				const aims = star < 0 ? takes : to === star;
				if (!aims && !moved.has(kind) && !PINS.has(rule)) continue;
				met.set(rule, (met.get(rule) ?? false) || aims);
			}
		}
	}
	return met;
}

/**
 * The rules `level`'s fastest play meets before the level that teaches them, each with that level's rule;
 * `met` is `metRules(level)`.
 */
export function earlyRules(
	level: Level,
	met: () => ReadonlyMap<Rule, boolean> = () => metRules(level),
): Map<Rule, RuleId> {
	const early = new Map<Rule, RuleId>();
	if (level.id >= LAST_GATE) return early;
	for (const [rule, aims] of met()) {
		const gate = (aims && AIMED_RULE[rule]) || REFUSAL_RULE[rule];
		if (gate && level.id < learnLevelOf(gate)) early.set(rule, gate);
	}
	return early;
}
