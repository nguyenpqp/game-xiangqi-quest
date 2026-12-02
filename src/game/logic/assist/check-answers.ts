import { inCheck, legalMoves, type Position, type Square } from '../xiangqi';

/** With red to move in check: the squares of the red pieces that have a legal move, each one an answer to the check. */
export function checkAnswers(position: Position): Square[] {
	if (position.turn !== 'red' || !inCheck(position, 'red')) return [];
	return [...new Set(legalMoves(position).map((m) => m.from))];
}
