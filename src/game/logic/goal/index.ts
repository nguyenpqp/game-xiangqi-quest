import type { Goal } from '../../config';
import { inCheck, type Move, outcome, type Piece, type Position, type Square } from '../xiangqi';

/** A black piece red took this round, and the square red took it on. */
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
		case 'capture':
			return capturedSoFar.some((c) => c.square === goal.square && c.piece.side === 'black');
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
