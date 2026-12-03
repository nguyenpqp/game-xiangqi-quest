import type { Level } from '../../src/game/config/index.ts';
import { repliesAt } from '../../src/game/logic/bot/index.ts';
import { type Kind, parseFen, type Square } from '../../src/game/logic/xiangqi/index.ts';
import { redKinds, redPlies } from './geometry.ts';
import { BudgetExceeded, Solver } from './solver.ts';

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

/**
 * Red cannot win within the move limit without moving a piece of `kind`: no spare move lets the player skip what the
 * level teaches. Past the solver budget it counts as not needed.
 */
export const needs =
	(kind: Kind): Proof =>
	(level) => {
		const without = new Solver(
			level.goal,
			repliesAt(level.id),
			200_000,
			(b, m) => b.board[m.from]?.kind !== kind,
		);
		try {
			return !without.wins(startOf(level), level.moveLimit);
		} catch (err) {
			if (err instanceof BudgetExceeded) return false;
			throw err;
		}
	};
