import {
	attackedBy,
	type Kind,
	type Move,
	opponent,
	type Piece,
	type Position,
	rankOf,
	SQUARES,
	type Square,
} from '../xiangqi';

const VALUE: Record<Kind, number> = {
	general: 0,
	advisor: 200,
	elephant: 200,
	horse: 400,
	chariot: 900,
	cannon: 450,
	soldier: 100,
};
const CROSSED_SOLDIER = 100;
/** Score per square controlled; small next to material, so it only breaks near ties. */
const MOBILITY = 5;

const crossed = (p: Piece, sq: Square): boolean =>
	p.side === 'red' ? rankOf(sq) <= 4 : rankOf(sq) >= 5;

export const pieceValue = (p: Piece, sq: Square): number =>
	VALUE[p.kind] + (p.kind === 'soldier' && crossed(p, sq) ? CROSSED_SOLDIER : 0);

/** Material and mobility, from the side to move's view. */
export function evaluate(pos: Position): number {
	let score = 0;
	for (let sq = 0; sq < SQUARES; sq++) {
		const p = pos.board[sq];
		if (p) score += p.side === pos.turn ? pieceValue(p, sq) : -pieceValue(p, sq);
	}
	const control = attackedBy(pos, pos.turn).size - attackedBy(pos, opponent(pos.turn)).size;
	return score + MOBILITY * control;
}

/** Captures first, the most valuable victim first; other moves keep their order. */
export function orderMoves(pos: Position, moves: Move[]): Move[] {
	const gain = (m: Move): number => {
		const victim = pos.board[m.to];
		return victim ? pieceValue(victim, m.to) : 0;
	};
	return moves.sort((a, b) => gain(b) - gain(a));
}
