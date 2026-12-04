import { openMoves, type RoundState } from '../round-state';
import { inCheck, type Square } from '../xiangqi';

/** With red to move in check: the squares of the red pieces with a move red may play, each one an answer to the check. */
export function checkAnswers(state: RoundState): Square[] {
	const { position } = state;
	if (position.turn !== 'red' || !inCheck(position, 'red')) return [];
	return [...new Set(openMoves(state).map((m) => m.from))];
}
