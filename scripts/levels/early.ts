import { type Level, learnLevelOf } from '../../src/game/config/index.ts';
import { chooseMoveSync } from '../../src/game/logic/bot/index.ts';
import { playMove, startRound, verdict } from '../../src/game/logic/round-state/index.ts';
import {
	applyMove,
	inCheck,
	legalMoves,
	type MoveKey,
	type Position,
	parseFen,
	parseMoveKey,
} from '../../src/game/logic/xiangqi/index.ts';
import type { RedFilter, Solver } from './solver.ts';

/** Check is taught at this saga level: before it, three stars never need a red check. */
export const TAUGHT_AT = learnLevelOf('check.give');

/** Getting out of check is taught at this saga level: before it, the bot gives red no check. */
export const BOT_QUIET_UNTIL = learnLevelOf('check.escape');

export const checkFree: RedFilter = (_, __, after) => !inCheck(after, 'black');

const givesCheck = (start: Position, key: MoveKey): boolean =>
	inCheck(applyMove(start, parseMoveKey(key)).position, 'black');

/**
 * Red's first moves that win within the move limit, up to two from check on. Before check is taught, a check counts
 * only when it wins in the fewest moves. Counted with the full solver: the check-free one also drops quiet keys whose
 * line needs a check.
 */
export function keyMoves(
	solver: Solver,
	start: Position,
	{ minMoves, moveLimit }: Pick<Level, 'minMoves' | 'moveLimit'>,
	early: boolean,
): MoveKey[] {
	if (!early) return solver.winningMoves(start, moveLimit, 2);
	const keys = solver.winningMoves(start, moveLimit);
	const fastest = new Set(solver.winningMoves(start, minMoves));
	return keys.filter((k) => fastest.has(k) || !givesCheck(start, k));
}

export const solutionChecks = (level: Pick<Level, 'fen' | 'solution'>): boolean => {
	let pos = parseFen(level.fen);
	for (const key of level.solution) {
		const red = pos.turn === 'red';
		pos = applyMove(pos, parseMoveKey(key)).position;
		if (red && inCheck(pos, 'black')) return true;
	}
	return false;
};

/** True when the game's bot, seeded as the board scene seeds it, answers some red first move with check. */
export function botChecksAfterFirstMove(level: Level): boolean {
	const start = startRound(level);
	return legalMoves(start.position).some((m) => {
		const state = playMove(start, m);
		if (verdict(state) !== null) return false;
		const reply = chooseMoveSync(level, state.position, state.history, {
			seed: level.id + state.history.length,
		});
		return inCheck(applyMove(state.position, reply).position, 'red');
	});
}
