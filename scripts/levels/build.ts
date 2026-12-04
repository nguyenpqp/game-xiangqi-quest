import type { Goal, Level } from '../../src/game/config/index.ts';
import type { Replies } from '../../src/game/logic/bot/index.ts';
import { followTarget } from '../../src/game/logic/round-state/index.ts';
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
import { homeIn } from './cast.ts';
import { checkFree, keyMoves } from './early.ts';
import type { Layout, Recipe } from './recipe.ts';
import { type Rng, rngOf, seedOf } from './rng.ts';
import { afterRed, BudgetExceeded, Solver } from './solver.ts';

/** A level found by one sample, before it gets its id, and the nodes its fewest moves took. */
export interface Candidate {
	level: Omit<Level, 'id'>;
	effort: number;
}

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

export function canStallBlack(pos: Position, goal: Goal): boolean {
	if (goal.type === 'mate') return false;
	return legalMoves(pos).some((move) => {
		const { position, met } = afterRed(goal, pos, move);
		return !met && outcome(position) !== null;
	});
}

/**
 * Whether red, within `moves` red moves and against any of `replies`, can reach a position where each of its moves
 * leaves black held: black to move, not mated or stalemated, with no reply. The round refuses such a move while red
 * has another (`openMoves`), so only there does a round end as `held`. A branch stops where the goal is met or the
 * game ends. Like the solver, it gives up past `budget` nodes with BudgetExceeded.
 */
export function reachesHeld(
	start: Position,
	goal: Goal,
	replies: Replies,
	movers: ReadonlySet<Kind>,
	moves: number,
	budget = Number.POSITIVE_INFINITY,
): boolean {
	const anyStill = (pos: Position) =>
		pos.board.some((p) => p?.side === 'black' && !movers.has(p.kind));
	/** The most red moves left with which a position was searched and no such position found. */
	const cleared = new Map<string, number>();
	let nodes = 0;
	const reaches = (pos: Position, aim: Goal, left: number): boolean => {
		if (left <= 0 || !anyStill(pos)) return false;
		const key = `${aim.type === 'capture' ? aim.square : ''}|${toFen(pos)}`;
		if ((cleared.get(key) ?? 0) >= left) return false;
		if (++nodes > budget) throw new BudgetExceeded();
		const tries = legalMoves(pos);
		let open = false;
		for (const move of tries) {
			const { position, met } = afterRed(aim, pos, move);
			if (met || outcome(position) !== null) {
				open = true;
				continue;
			}
			const answers = replies(position);
			if (answers.length === 0) continue;
			open = true;
			const next = followTarget(aim, move);
			for (const reply of answers)
				if (reaches(applyMove(position, reply).position, followTarget(next, reply), left - 1))
					return true;
		}
		if (tries.length > 0 && !open) return true;
		cleared.set(key, left);
		return false;
	};
	return reaches(start, goal, moves);
}

/** How a mate line ends: a checkmate, or a stalemate on the rows that teach a win with no moves left. */
export type MateEnd = 'checkmate' | 'stalemate';

/** A check level ends on a plain check, a mate level on the end its row teaches: a checkmate unless told. */
export function endsAsTaught(goal: Goal, end: Position, ends: MateEnd = 'checkmate'): boolean {
	const result = outcome(end);
	return goal.type === 'check' ? result === null : goal.type !== 'mate' || result === ends;
}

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

export function attempt(recipe: Recipe, seed: string): Candidate | null {
	const rng = rngOf(seedOf(seed));
	const { cast } = recipe;
	const layout = recipe.layout(rng, cast);
	const placed = layout && place(rng, layout.pieces, (side, kind) => homeIn(cast, side, kind));
	if (!placed) return null;
	const { position, at } = placed;
	if (!isFairStart(position, recipe.startInCheck)) return null;
	const goal = goalOf(recipe, layout, at, position, rng);
	if (!goal || recipe.accept?.({ position, goal, at }) === false) return null;
	if (canStallBlack(position, goal)) return null;
	// Most samples hold no win in range: drop them on an eighth of the budget, and spend the rest
	// only on the key-move proof and the line of a win found.
	const solver = new Solver(goal, recipe.replies, recipe.budget / 8);
	try {
		const [lo, hi] = recipe.moves;
		const minMoves = solver.distance(position, hi);
		if (minMoves === null || minMoves < lo) return null;
		const effort = solver.nodes;
		solver.budget = recipe.budget;
		const { mover } = recipe;
		const stars = recipe.checkFree
			? new Solver(goal, recipe.replies, recipe.budget, checkFree)
			: solver;
		if (!stars.wins(position, minMoves)) return null;
		const moveLimit = minMoves + recipe.slack;
		const keys = recipe.unique
			? keyMoves(solver, position, { minMoves, moveLimit }, !!recipe.checkFree)
			: [];
		if (recipe.unique && keys.length !== 1) return null;
		const fastest = mover ? solver.winningMoves(position, minMoves) : [];
		if (fastest.some((k) => position.board[parseMoveKey(k).from]?.kind !== mover)) return null;
		// The first fastest win in key order, or, when it does not prove the row, the first one that does.
		const firsts = recipe.unique
			? keys
			: recipe.prove
				? stars.winningMoves(position, minMoves)
				: [undefined];
		for (const first of firsts) {
			const solution = stars.line(position, minMoves, first, recipe.rankReply);
			const { redKinds, end } = playLine(position, solution);
			if (mover && redKinds.some((k) => k !== mover)) continue;
			if (recipe.uses?.some((k) => !redKinds.includes(k))) continue;
			if (!endsAsTaught(goal, end, recipe.ends)) continue;
			const level: Omit<Level, 'id'> = {
				kind: recipe.kind,
				fen: toFen(position),
				goal,
				moveLimit,
				minMoves,
				bot: recipe.bot ?? 'line',
				solution,
				...(recipe.teach ? { teach: recipe.teach } : {}),
			};
			const extra = recipe.booster ? recipe.booster(level) : {};
			if (!extra) continue;
			const full = { ...level, ...extra };
			if (recipe.prove && !recipe.prove(full)) continue;
			return reachesHeld(position, goal, recipe.replies, recipe.movers, moveLimit, recipe.budget)
				? null
				: { level: full, effort };
		}
		return null;
	} catch (err) {
		if (err instanceof BudgetExceeded) return null;
		throw err;
	}
}
