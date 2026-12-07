import { blackMovesAt, type Level, movesRange, rowOf } from '../../src/game/config/index.ts';
import { repliesAt } from '../../src/game/logic/bot/index.ts';
import { type Capture, goalMet } from '../../src/game/logic/goal/index.ts';
import { followTarget } from '../../src/game/logic/round-state/index.ts';
import {
	applyMove,
	legalMoves,
	moveKey,
	type Position,
	parseFen,
	parseMoveKey,
} from '../../src/game/logic/xiangqi/index.ts';
import { isFairStart } from './board.ts';
import { boosterRuleOf } from './booster.ts';
import { canStallBlack, endsAsTaught } from './build.ts';
import { checkFree, keyMoves, solutionChecks, TAUGHT_AT } from './early.ts';
import { HELD_PAST_LIMIT, MAX_REFUSED_FIRST, reachesHeld, refusedFirstMoves } from './held.ts';
import { needsUniqueKey, slackOf } from './roles.ts';
import { mateEndOf, rowProblems, startsInCheck } from './row-checks.ts';
import { Solver } from './solver.ts';

/** What is wrong with the stored line; `legal` is false when a move of it cannot be played. */
function replayProblems(level: Level, start: Position): { out: string[]; legal: boolean } {
	const out: string[] = [];
	let pos = start;
	const captures: Capture[] = [];
	let goal = level.goal;
	for (const [i, key] of level.solution.entries()) {
		if (!legalMoves(pos).some((m) => moveKey(m) === key))
			return { out: [`move ${i + 1} ${key} is not legal`], legal: false };
		const move = parseMoveKey(key);
		const { position, captured } = applyMove(pos, move);
		if (captured && pos.turn === 'red') captures.push({ piece: captured, square: move.to });
		pos = position;
		goal = followTarget(goal, move);
		const met = pos.turn === 'black' && goalMet(goal, pos, move, captures);
		const last = i === level.solution.length - 1;
		if (met !== last) out.push(`the goal ${met ? 'holds early' : 'is unmet'} after move ${i + 1}`);
	}
	if (!endsAsTaught(level.goal, pos, mateEndOf(level.id)))
		out.push('the solution does not end as its goal and row teach');
	return { out, legal: true };
}

export function problemsOf(level: Level): string[] {
	const start = parseFen(level.fen);
	const { out, legal } = replayProblems(level, start);
	if (!isFairStart(start, startsInCheck(level.id)))
		out.push('the start is not a fair position with red to move');
	if (canStallBlack(start, level.goal)) out.push('a red first move leaves black no legal reply');
	const replies = repliesAt(level.id);
	if (level.solution.length !== 2 * level.minMoves - 1)
		out.push('the solution length does not match minMoves');
	const row = rowOf(level.id);
	const [lo, hi] = row ? movesRange(row) : [level.minMoves, level.minMoves];
	if (level.minMoves < lo || level.minMoves > hi)
		out.push(`minMoves ${level.minMoves} is outside the row's ${lo}–${hi}`);
	if (level.moveLimit !== level.minMoves + slackOf(level.id))
		out.push('moveLimit breaks the slack rule');
	const early = level.id < TAUGHT_AT;
	if (early && solutionChecks(level)) out.push('the solution gives check before check is taught');
	const solver = new Solver(level.goal, replies);
	if (!solver.wins(start, level.minMoves))
		out.push(`the solver finds no forced win in ${level.minMoves}`);
	// Before check is taught, three stars count the fewest moves of a win with no red check.
	const fastest = early
		? new Solver(level.goal, replies, Number.POSITIVE_INFINITY, checkFree)
		: solver;
	if (fastest.wins(start, level.minMoves - 1)) out.push('the solver finds a faster win');
	if (needsUniqueKey(level.id, level.kind, level.goal.type)) {
		const keys = keyMoves(solver, start, level, early);
		if (keys.length !== 1 || keys[0] !== level.solution[0])
			out.push(`key moves within the limit: ${keys.join(' ')}`);
	}
	const rule = boosterRuleOf(level.id);
	const extra = rule?.(level);
	if (rule && !extra) out.push('the booster that unlocks here does not matter');
	if (extra?.bait !== level.bait)
		out.push(`the bait is ${level.bait}, the rule finds ${extra?.bait}`);
	const refused = refusedFirstMoves(start, level.goal, replies, blackMovesAt(level.id));
	if (refused > MAX_REFUSED_FIRST)
		out.push(`the round refuses ${refused} red first moves, more than ${MAX_REFUSED_FIRST}`);
	if (legal) out.push(...rowProblems(level));
	// Searched last and on a sound level only: it walks every red play within the move limit and a revive.
	if (
		out.length === 0 &&
		reachesHeld(
			start,
			level.goal,
			replies,
			blackMovesAt(level.id),
			level.moveLimit + HELD_PAST_LIMIT,
		)
	)
		out.push('red can reach a position where each of its moves leaves black held');
	return out.map((p) => `level ${level.id}: ${p}`);
}
