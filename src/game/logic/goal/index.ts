import type { Goal } from '../../config';
import { inCheck, type Move, outcome, type Piece, type Position, type Square } from '../xiangqi';

export interface Capture {
	piece: Piece;
	square: Square;
}

/** True when red has met `goal` in `position`, reached by `lastMove` (null before any move). */
export function goalMet(
	goal: Goal,
	position: Position,
	lastMove: Move | null,
	capturedSoFar: readonly Capture[],
): boolean {
	switch (goal.type) {
		case 'capture': {
			const last = capturedSoFar.at(-1);
			return (
				position.turn === 'black' &&
				lastMove?.to === goal.square &&
				last?.square === goal.square &&
				last.piece.side === 'black'
			);
		}
		case 'reach':
			return lastMove?.to === goal.square && position.board[goal.square]?.side === 'red';
		case 'check':
			return inCheck(position, 'black');
		case 'mate':
			return position.turn === 'black' && outcome(position) !== null;
		case 'captureAll':
			return !position.board.some((p) => p?.side === 'black' && p.kind !== 'general');
	}
}

export { cardTopic, goalBrief, goalLabel, goalSquares, infoLabel, TOPIC_SEP } from './brief';
