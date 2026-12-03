import { allowedMoves, inCheck, type Position, type Square, type Trail } from '../xiangqi';

/** With red to move in check: the squares of the red pieces with an allowed move, each one an answer to the check. */
export function checkAnswers(position: Position, trail: Trail): Square[] {
	if (position.turn !== 'red' || !inCheck(position, 'red')) return [];
	return [...new Set(allowedMoves(trail, position).map((m) => m.from))];
}
