import { applyMove, attackedBy, type Move, opponent, type Position } from '../xiangqi';
import { pieceValue } from './eval';
import type { BotRun } from './search';

/**
 * The value of the mover's pieces that the other side attacks once `move` is played, plus 1 for a
 * capture: of two equally safe moves, a fleeing bot does not take a piece.
 */
function danger(pos: Position, move: Move): number {
	const { position: after, captured } = applyMove(pos, move);
	const attacked = attackedBy(after, opponent(pos.turn));
	let total = captured ? 1 : 0;
	for (const sq of attacked) {
		const p = after.board[sq];
		if (p && p.side === pos.turn) total += pieceValue(p, sq);
	}
	return total;
}

/**
 * Tries each of `moves`, one node each, and plays a random one of those that leave the least value under attack.
 * `moves` must hold a move.
 */
export class Flee implements BotRun {
	nodes = 0;
	private readonly moves: readonly Move[];
	private readonly scores: number[] = [];
	private result: Move | null = null;
	private readonly root: Position;
	private readonly random: () => number;

	constructor(root: Position, random: () => number, moves: readonly Move[]) {
		this.root = root;
		this.random = random;
		this.moves = moves;
	}

	step(maxNodes: number): Move | null {
		const stop = this.nodes + maxNodes;
		while (!this.result && this.nodes < stop) {
			this.nodes++;
			this.scores.push(danger(this.root, this.moves[this.scores.length] as Move));
			if (this.scores.length === this.moves.length) this.result = this.pick();
		}
		return this.result;
	}

	private pick(): Move {
		const least = Math.min(...this.scores);
		const safest = this.moves.filter((_, i) => this.scores[i] === least);
		return safest[Math.floor(this.random() * safest.length)] as Move;
	}
}
