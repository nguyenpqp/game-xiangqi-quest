import type { Level } from '../../src/game/config/index.ts';
import { repliesAt } from '../../src/game/logic/bot/index.ts';
import {
	applyMove,
	type Kind,
	type Move,
	type Position,
	parseFen,
	parseMoveKey,
	type Square,
} from '../../src/game/logic/xiangqi/index.ts';
import { attacksOf, redKinds, redPlies } from './geometry.ts';
import { BudgetExceeded, type RedFilter, Solver } from './solver.ts';

/** True when the stored level shows its theme: the position holds the motif and the solution uses it. */
export type Proof = (level: Level) => boolean;

export const targetOf = (level: Level): Square => ('square' in level.goal ? level.goal.square : -1);
export const startOf = (level: Level) => parseFen(level.fen);
export const lastPly = (level: Level) => redPlies(level).at(-1);

/** The solution's last red move captures with a piece of `kind`. */
export const capturesWith = (level: Level, kind: Kind): boolean => {
	const last = lastPly(level);
	return last?.piece.kind === kind && last.captured !== null;
};

export const only = (level: Level, kind: Kind): boolean => {
	const kinds = redKinds(level);
	return kinds.size === 1 && kinds.has(kind);
};

/** The solution moves a piece of each kind. */
export const uses =
	(...kinds: Kind[]): Proof =>
	(level) => {
		const moved = redKinds(level);
		return kinds.every((k) => moved.has(k));
	};

/** The solution moves `kind` and at least one other kind. */
export const teamsUp =
	(kind: Kind): Proof =>
	(level) => {
		const moved = redKinds(level);
		return moved.has(kind) && moved.size >= 2;
	};

/** `check` on a solver of the level against its bot, red's moves limited by `allows`; false past the budget. */
function solves(level: Level, check: (solver: Solver) => boolean, allows?: RedFilter): boolean {
	try {
		return check(new Solver(level.goal, repliesAt(level.id), 200_000, allows));
	} catch (err) {
		if (err instanceof BudgetExceeded) return false;
		throw err;
	}
}

/**
 * Red cannot win within the move limit without moving a piece of `kind`: no spare move lets the player skip what the
 * level teaches. Past the solver budget it counts as not needed.
 */
export const needs =
	(kind: Kind): Proof =>
	(level) =>
		solves(
			level,
			(without) => !without.wins(startOf(level), level.moveLimit),
			(b, m) => b.board[m.from]?.kind !== kind,
		);

/**
 * Red's `move` of a `kind` piece captures nothing, and the piece then attacks two black pieces it did not attack
 * before.
 */
const forkMove = (kind: Kind, before: Position, move: Move): boolean => {
	if (before.board[move.from]?.kind !== kind || before.board[move.to]) return false;
	const after = applyMove(before, move).position.board;
	const was = new Set(attacksOf(before.board, move.from));
	const hit = attacksOf(after, move.to).filter((sq) => {
		const p = after[sq];
		return p?.side === 'black' && p.kind !== 'general' && !was.has(sq);
	});
	return hit.length >= 2;
};

/** A `captureAll` level whose solution forks with a `kind` piece. */
export const forks =
	(kind: Kind): Proof =>
	(level) =>
		level.goal.type === 'captureAll' &&
		redPlies(level).some((ply) => forkMove(kind, ply.before, ply.move));

/**
 * Every red first move that wins in `minMoves` against the level's bot is a fork by `kind`. Past the solver budget it
 * is not.
 */
export const forksFirst =
	(kind: Kind): Proof =>
	(level) => {
		const start = startOf(level);
		return solves(level, (solver) =>
			solver
				.winningMoves(start, level.minMoves)
				.every((key) => forkMove(kind, start, parseMoveKey(key))),
		);
	};
