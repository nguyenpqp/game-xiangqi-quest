import { applyMove, legalMoves, type Move, outcome, type Position } from '../xiangqi';
import { evaluate, orderMoves } from './eval';
import { shuffle } from './rng';

/** A move choice that runs a few nodes at a time; a node is one position the bot creates. */
export interface BotRun {
	readonly nodes: number;
	/** Visits at most `maxNodes` nodes; gives the move once chosen, and the same move after that. */
	step(maxNodes: number): Move | null;
}

/** Whether the root may play `move`. */
export type Keep = (pos: Position, move: Move) => boolean;

/**
 * The `moves`, legal ones by default, that pass each of `keeps`, in order. A `keep` that would leave no move is
 * skipped, so a position with only unwanted moves still has a move.
 */
export function movesOf(
	pos: Position,
	keeps: readonly Keep[] = [],
	moves: Move[] = legalMoves(pos),
): Move[] {
	let out = moves;
	for (const keep of keeps) {
		const kept = out.filter((m) => keep(pos, m));
		if (kept.length > 0) out = kept;
	}
	return out;
}

/** The score of a side mated at ply 0; a mate at ply p scores MATE - p, so a quicker mate wins. */
const MATE = 100_000;
const MATE_FOUND = MATE - 1_000;

/** One position on the search path. Its ply is its index on the stack. */
interface Frame {
	pos: Position;
	moves: Move[];
	next: number;
	alpha: number;
	beta: number;
	best: number;
}

/** The score of a side with no legal move at `ply`: it has lost, in check or not. */
const lost = (ply: number): number => -(MATE - ply);

/**
 * Iterative-deepening alpha-beta (negamax) on an explicit stack, so the search can stop after any
 * node and go on in the next `step`. It ends at `maxDepth`, at a proven mate, or after `budget`
 * nodes; then it plays the best move of the deepest iteration, a part-done one included, as the
 * last best move is searched first. The root must have a legal move.
 */
export class Search implements BotRun {
	nodes = 0;
	private rootMoves: Move[];
	private readonly stack: Frame[] = [];
	private depth = 0;
	private iterationBest: Move | null = null;
	private result: Move | null = null;
	private readonly root: Position;
	private readonly budget: number;
	private readonly maxDepth: number;
	private readonly random: () => number;
	/** Scores a position from the view of the side to move. */
	private readonly score: (pos: Position) => number;

	constructor(
		root: Position,
		budget: number,
		maxDepth: number,
		random: () => number,
		score: (pos: Position) => number = evaluate,
		/** The moves the root chooses among; deeper plies play every legal move. */
		rootMoves: Move[] = legalMoves(root),
	) {
		this.root = root;
		this.budget = budget;
		this.maxDepth = maxDepth;
		this.random = random;
		this.score = score;
		this.rootMoves = rootMoves;
	}

	step(maxNodes: number): Move | null {
		const stop = this.nodes + maxNodes;
		while (!this.result && this.nodes < stop) {
			if (this.nodes > 0 && this.nodes >= this.budget) {
				this.result = this.iterationBest ?? (this.rootMoves[0] as Move);
			} else if (this.nodes === 0) this.expandRoot();
			else if (this.stack.length === 0) this.startIteration();
			else this.advance();
		}
		return this.result;
	}

	private expandRoot(): void {
		this.nodes++;
		this.rootMoves = orderMoves(this.root, shuffle(this.rootMoves, this.random));
		if (this.rootMoves.length === 1) this.result = this.rootMoves[0] as Move;
	}

	private startIteration(): void {
		const best = this.iterationBest;
		if (best) this.rootMoves = [best, ...this.rootMoves.filter((m) => m !== best)];
		this.depth++;
		this.iterationBest = null;
		this.stack.push({
			pos: this.root,
			moves: this.rootMoves,
			next: 0,
			alpha: -Infinity,
			beta: Infinity,
			best: -Infinity,
		});
	}

	private advance(): void {
		const ply = this.stack.length - 1;
		const f = this.stack[ply] as Frame;
		if (f.next >= f.moves.length || f.alpha >= f.beta) {
			this.close();
			return;
		}
		const child = applyMove(f.pos, f.moves[f.next++] as Move).position;
		this.nodes++;
		if (this.depth - ply === 1) {
			this.report(f, -(outcome(child) ? lost(ply + 1) : this.score(child)));
			return;
		}
		const moves = legalMoves(child);
		if (moves.length === 0) {
			this.report(f, -lost(ply + 1));
			return;
		}
		this.stack.push({
			pos: child,
			moves: orderMoves(child, moves),
			next: 0,
			alpha: -f.beta,
			beta: -f.alpha,
			best: -Infinity,
		});
	}

	private report(f: Frame, score: number): void {
		if (score > f.best) {
			f.best = score;
			if (f === this.stack[0]) this.iterationBest = f.moves[f.next - 1] as Move;
		}
		if (score > f.alpha) f.alpha = score;
	}

	private close(): void {
		const done = this.stack.pop() as Frame;
		const parent = this.stack[this.stack.length - 1];
		if (parent) {
			this.report(parent, -done.best);
			return;
		}
		if (this.depth >= this.maxDepth || Math.abs(done.best) >= MATE_FOUND) {
			this.result = this.iterationBest;
		}
	}
}
