import type { Level } from '../../src/game/config/index.ts';
import { type Capture, goalMet } from '../../src/game/logic/goal/index.ts';
import {
	applyMove,
	legalMoves,
	moveKey,
	type Position,
	parseFen,
	parseMoveKey,
} from '../../src/game/logic/xiangqi/index.ts';
import { isFairStart } from './board.ts';
import { canStallBlack, endsAsTaught } from './build.ts';
import { needsUniqueKey, slackOf } from './plan.ts';
import { Solver } from './solver.ts';

/** Plays the solution with the round's own goal check; problems with the replay, if any. */
function replayProblems(level: Level, start: Position): string[] {
	const out: string[] = [];
	let pos = start;
	const captures: Capture[] = [];
	for (const [i, key] of level.solution.entries()) {
		if (!legalMoves(pos).some((m) => moveKey(m) === key))
			return [`move ${i + 1} ${key} is not legal`];
		const move = parseMoveKey(key);
		const { position, captured } = applyMove(pos, move);
		if (captured && pos.turn === 'red') captures.push({ piece: captured, square: move.to });
		pos = position;
		const met = pos.turn === 'black' && goalMet(level.goal, pos, move, captures);
		const last = i === level.solution.length - 1;
		if (met !== last) out.push(`the goal ${met ? 'holds early' : 'is unmet'} after move ${i + 1}`);
	}
	if (!endsAsTaught(level.goal, pos))
		out.push('the solution ends on a stalemate or on a mate where a check is taught');
	return out;
}

/**
 * What is wrong with `level`, checked from its written data alone: a fair start, a solution that
 * replays legally and meets the goal only at its end, the fewest red moves proved by a fresh
 * solver, the move limit, and the single key move where one is due.
 */
export function problemsOf(level: Level): string[] {
	const start = parseFen(level.fen);
	const out = replayProblems(level, start);
	if (!isFairStart(start)) out.push('the start is not a fair position with red to move');
	if (canStallBlack(start, level.goal)) out.push('a red first move leaves black no legal reply');
	if (level.solution.length !== 2 * level.minMoves - 1)
		out.push('the solution length does not match minMoves');
	if (level.moveLimit !== level.minMoves + slackOf(level))
		out.push('moveLimit breaks the slack rule');
	const solver = new Solver(level.goal);
	if (!solver.wins(start, level.minMoves))
		out.push(`the solver finds no forced win in ${level.minMoves}`);
	if (solver.wins(start, level.minMoves - 1)) out.push('the solver finds a faster win');
	if (needsUniqueKey(level)) {
		const keys = solver.winningMoves(start, level.moveLimit, 2);
		if (keys.length !== 1 || keys[0] !== level.solution[0])
			out.push(`key moves within the limit: ${keys.join(' ')}`);
	}
	return out.map((p) => `level ${level.id}: ${p}`);
}
