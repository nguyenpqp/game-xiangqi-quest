import type { Goal } from '../../src/game/config/index.ts';
import { goalMet } from '../../src/game/logic/goal/index.ts';
import {
	applyMove,
	inCheck,
	type Kind,
	legalMoves,
	type Move,
	type MoveKey,
	moveKey,
	type Position,
	type Side,
	SQUARES,
	toFen,
} from '../../src/game/logic/xiangqi/index.ts';

export class BudgetExceeded extends Error {}

/** The position after red plays `move`, and whether the goal holds right then. */
export function afterRed(goal: Goal, pos: Position, move: Move) {
	const { position, captured } = applyMove(pos, move);
	const taken = captured ? [{ piece: captured, square: move.to }] : [];
	return { position, captured, met: goalMet(goal, position, move, taken) };
}

interface Child {
	move: Move;
	position: Position;
	met: boolean;
	/** Search order: goal first, then checks, then captures. */
	rank: number;
}

const CODE: Record<Side, Record<Kind, string>> = {
	red: {
		general: 'K',
		advisor: 'A',
		elephant: 'B',
		horse: 'N',
		chariot: 'R',
		cannon: 'C',
		soldier: 'P',
	},
	black: {
		general: 'k',
		advisor: 'a',
		elephant: 'b',
		horse: 'n',
		chariot: 'r',
		cannon: 'c',
		soldier: 'p',
	},
};

/** The memo key: exact like a FEN, but shorter and cheaper, since every node builds one. */
function keyOf(pos: Position): string {
	let s = pos.turn === 'red' ? 'w' : 'b';
	for (let sq = 0; sq < SQUARES; sq++) {
		const p = pos.board[sq];
		if (p) s += String.fromCharCode(40 + sq) + CODE[p.side][p.kind];
	}
	return s;
}

const moveId = (m: Move): number => m.from * SQUARES + m.to;

/**
 * Proves goals by an AND-OR search: red wins within n when one red move meets the goal, or leaves
 * black a position where every black reply lets red win within n - 1. A side with no legal move
 * and the goal unmet is no win for red. Results are memoised per position and depth; the node
 * budget makes a run give up the same way on every machine.
 */
export class Solver {
	nodes = 0;
	/** Nodes this solver may visit in all before it throws BudgetExceeded. */
	budget: number;
	private readonly goal: Goal;
	/** Smallest n proven to win (red to move) or to hold (black to move). */
	private readonly proven = new Map<string, number>();
	/** Largest n proven not to. */
	private readonly refuted = new Map<string, number>();
	/** The black reply that last refuted red, per depth: tried first next time. */
	private readonly killers: number[] = [];

	constructor(goal: Goal, budget = Number.POSITIVE_INFINITY) {
		this.goal = goal;
		this.budget = budget;
	}

	/** Red, to move in `pos`, forces the goal within `n` red moves against every defence. */
	wins(pos: Position, n: number): boolean {
		if (n <= 0) return false;
		return this.memo(pos, n, () => {
			if (n === 1) return legalMoves(pos).some((m) => afterRed(this.goal, pos, m).met);
			const children = this.children(pos);
			return children.some((c) => c.met) || children.some((c) => this.holds(c.position, n - 1));
		});
	}

	/** Black is to move in `pos`; every black reply leaves red a win within `n`. */
	holds(pos: Position, n: number): boolean {
		return this.memo(pos, n, () => {
			const replies = legalMoves(pos);
			if (replies.length === 0) return false;
			const k = replies.findIndex((m) => moveId(m) === this.killers[n]);
			if (k > 0) replies.unshift(...replies.splice(k, 1));
			for (const m of replies) {
				if (!this.wins(applyMove(pos, m).position, n)) {
					this.killers[n] = moveId(m);
					return false;
				}
			}
			return true;
		});
	}

	/** The fewest red moves that force the goal, or null when more than `max` are needed. */
	distance(pos: Position, max: number): number | null {
		for (let n = 1; n <= max; n++) if (this.wins(pos, n)) return n;
		return null;
	}

	/** Red's moves in `pos` that force the goal within `n` red moves, in key order; stops at `stopAt`. */
	winningMoves(pos: Position, n: number, stopAt = Number.POSITIVE_INFINITY): MoveKey[] {
		const out: MoveKey[] = [];
		for (const c of this.children(pos)) {
			if (c.met || (n > 1 && this.holds(c.position, n - 1))) out.push(moveKey(c.move));
			if (out.length >= stopAt) break;
		}
		return out.sort();
	}

	/**
	 * The main line of a win in exactly `d` red moves: red's first winning move in key order, black's
	 * longest resistance (ties to the first in key order), until the goal holds.
	 */
	line(pos: Position, d: number, firstMove?: MoveKey): MoveKey[] {
		const out: MoveKey[] = [];
		let p = pos;
		for (let left = d; left > 0; left--) {
			const children = this.children(p)
				.map((c) => ({ ...c, key: moveKey(c.move) }))
				.sort((a, b) => (a.key < b.key ? -1 : 1));
			const wanted = out.length === 0 ? firstMove : undefined;
			const red = children.find(
				(c) =>
					(!wanted || c.key === wanted) &&
					(left === 1 ? c.met : !c.met && this.holds(c.position, left - 1)),
			);
			if (!red) throw new Error(`no red move wins in exactly ${left} from ${toFen(p)}`);
			out.push(red.key);
			if (left === 1) break;
			let best: { key: MoveKey; position: Position; dist: number } | null = null;
			for (const move of legalMoves(red.position)) {
				const position = applyMove(red.position, move).position;
				const dist = this.distance(position, left - 1) ?? Number.POSITIVE_INFINITY;
				const key = moveKey(move);
				if (!best || dist > best.dist || (dist === best.dist && key < best.key)) {
					best = { key, position, dist };
				}
			}
			if (best?.dist !== left - 1) throw new Error(`black outlasts the proof at ${toFen(p)}`);
			out.push(best.key);
			p = best.position;
		}
		return out;
	}

	private memo(pos: Position, n: number, search: () => boolean): boolean {
		const key = keyOf(pos);
		if ((this.proven.get(key) ?? Number.POSITIVE_INFINITY) <= n) return true;
		if ((this.refuted.get(key) ?? 0) >= n) return false;
		if (++this.nodes > this.budget) throw new BudgetExceeded();
		const result = search();
		(result ? this.proven : this.refuted).set(key, n);
		return result;
	}

	private children(pos: Position): Child[] {
		return legalMoves(pos)
			.map((move) => {
				const { position, captured, met } = afterRed(this.goal, pos, move);
				const rank = met ? 0 : inCheck(position, 'black') ? 1 : captured ? 2 : 3;
				return { move, position, met, rank };
			})
			.sort((a, b) => a.rank - b.rank);
	}
}
