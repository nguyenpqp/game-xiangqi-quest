import type { Goal, Level } from '../../src/game/config/index.ts';
import {
	applyMove,
	type Kind,
	legalMoves,
	type MoveKey,
	outcome,
	type Position,
	parseMoveKey,
	toFen,
} from '../../src/game/logic/xiangqi/index.ts';
import { isFairStart, place } from './board.ts';
import type { Layout, Recipe } from './recipe.ts';
import { type Rng, rngOf, seedOf } from './rng.ts';
import { afterRed, BudgetExceeded, Solver } from './solver.ts';

/** A level found by one sample, before it gets its id, and the nodes its fewest moves took. */
export interface Candidate {
	level: Omit<Level, 'id'>;
	effort: number;
}

const botOf = (r: Recipe): Level['bot'] =>
	r.kind === 'puzzle' ? 'line' : r.goal === 'captureAll' ? 'flee' : 'fight';

function goalOf(
	recipe: Recipe,
	layout: Layout,
	at: readonly number[],
	pos: Position,
	rng: Rng,
): Goal | null {
	switch (recipe.goal) {
		case 'capture':
			return layout.target === undefined
				? null
				: { type: 'capture', square: at[layout.target] as number };
		case 'reach': {
			const free = (layout.star ?? []).filter((sq) => !pos.board[sq]);
			return free.length ? { type: 'reach', square: rng.pick(free) } : null;
		}
		default:
			return { type: recipe.goal };
	}
}

/** Some red first move would leave black with no legal reply while the goal is unmet. */
export function canStallBlack(pos: Position, goal: Goal): boolean {
	if (goal.type === 'mate') return false;
	return legalMoves(pos).some((move) => {
		const { position, met } = afterRed(goal, pos, move);
		return !met && outcome(position) !== null;
	});
}

/** A check level ends on a plain check, a mate level on a true checkmate rather than a stalemate. */
export function endsAsTaught(goal: Goal, end: Position): boolean {
	const result = outcome(end);
	return goal.type === 'check' ? result === null : goal.type !== 'mate' || result === 'checkmate';
}

/** The kind of each red piece that moves in `line` from `pos`, and the position at its end. */
function playLine(
	pos: Position,
	line: readonly MoveKey[],
): { redKinds: (Kind | undefined)[]; end: Position } {
	const redKinds: (Kind | undefined)[] = [];
	let end = pos;
	for (const key of line) {
		const move = parseMoveKey(key);
		if (end.turn === 'red') redKinds.push(end.board[move.from]?.kind);
		end = applyMove(end, move).position;
	}
	return { redKinds, end };
}

/**
 * Samples slot attempt `seed` of `recipe` and keeps it only when the solver proves it: the fewest
 * red moves that force the goal lie in `recipe.moves`, and every other rule of the recipe holds.
 */
export function attempt(recipe: Recipe, seed: string): Candidate | null {
	const rng = rngOf(seedOf(seed));
	const layout = recipe.layout(rng);
	const placed = layout && place(rng, layout.pieces);
	if (!placed) return null;
	const { position, at } = placed;
	if (!isFairStart(position)) return null;
	const goal = goalOf(recipe, layout, at, position, rng);
	if (!goal || recipe.accept?.({ position, goal, at }) === false) return null;
	if (canStallBlack(position, goal)) return null;
	// Most samples hold no win in range: drop them on an eighth of the budget, and spend the rest
	// only on the key-move proof and the line of a win found.
	const solver = new Solver(goal, recipe.budget / 8);
	try {
		const [lo, hi] = recipe.moves;
		const minMoves = solver.distance(position, hi);
		if (minMoves === null || minMoves < lo) return null;
		const effort = solver.nodes;
		solver.budget = recipe.budget;
		const moveLimit = minMoves + recipe.slack;
		const keys = recipe.unique ? solver.winningMoves(position, moveLimit, 2) : [];
		if (recipe.unique && keys.length !== 1) return null;
		const { mover } = recipe;
		const fastest = mover ? solver.winningMoves(position, minMoves) : [];
		if (fastest.some((k) => position.board[parseMoveKey(k).from]?.kind !== mover)) return null;
		const solution = solver.line(position, minMoves, keys[0]);
		const { redKinds, end } = playLine(position, solution);
		if (mover && redKinds.some((k) => k !== mover)) return null;
		if (recipe.uses?.some((k) => !redKinds.includes(k))) return null;
		if (!endsAsTaught(goal, end)) return null;
		const level: Omit<Level, 'id'> = {
			kind: recipe.kind,
			fen: toFen(position),
			goal,
			moveLimit,
			minMoves,
			bot: botOf(recipe),
			solution,
			...(recipe.focus ? { focus: recipe.focus } : {}),
			...(recipe.teach ? { teach: recipe.teach } : {}),
		};
		return { level, effort };
	} catch (err) {
		if (err instanceof BudgetExceeded) return null;
		throw err;
	}
}
