import type { LevelRound } from '@zp/nibble';
import { endgameStrength, matchStrength } from '../config';
import { type RoundState, stars, verdict } from '../logic/round-state';
import { outcome } from '../logic/xiangqi';

function outOfMovesNote({ level }: RoundState): string {
	if (matchStrength(level)) return 'match.draw';
	return endgameStrength(level) ? 'assist.endgameOutOfMoves' : 'assist.lostOutOfMoves';
}

/**
 * Tells the kit how the round stands: a win with its stars, out of moves with the revive offer (a draw with none on a
 * full game), or red with no legal move. True once the round is over or waits on the revive gate; `revive` runs if
 * the player takes it. A win's result waits on `celebration`.
 */
export function reportVerdict(
	round: LevelRound,
	state: RoundState,
	revive: () => void,
	celebration?: Promise<void>,
): boolean {
	// A side with no legal move loses in Xiangqi, out of check too: a beginner expects a draw there, so the result says why.
	const stalemate = () => outcome(state.position) === 'stalemate';
	switch (verdict(state)) {
		case 'won':
			round.win({
				stars: stars(state),
				...(stalemate() && { notes: ['round.stalemateWin'] }),
				...(celebration && { resultAfter: celebration }),
			});
			return true;
		case 'outOfMoves':
			// A full game begins with no revive, so this ends it: the kit has no draw, and the note says it is one.
			round.fail('out_of_resource', {
				label: 'round.revive',
				revive,
				notes: [outOfMovesNote(state)],
			});
			return true;
		case 'mated':
			round.fail('objective_unmet', {
				notes: [stalemate() ? 'round.stalemateLoss' : 'round.matedLoss'],
			});
			return true;
		case null:
			return false;
	}
}
