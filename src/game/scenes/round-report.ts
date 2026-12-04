import type { LevelRound } from '@zp/nibble';
import { endgameStrength, matchRung } from '../config';
import { type RoundState, stars, stuck, stuckWin, verdict } from '../logic/round-state';

function outOfMovesNote({ level }: RoundState): string {
	if (matchRung(level)) return 'match.draw';
	return endgameStrength(level) ? 'assist.endgameOutOfMoves' : 'assist.lostOutOfMoves';
}

/** Why the side to move lost, as the result says it: a beginner expects a draw when a side has no move. */
const WIN_NOTE = {
	checkmate: null,
	stalemate: 'round.stalemateWin',
	banned: 'round.bannedWin',
} as const;
const LOSS_NOTE = {
	checkmate: 'round.matedLoss',
	stalemate: 'round.stalemateLoss',
	banned: 'round.bannedLoss',
} as const;

/**
 * Tells the kit how the round stands: a win with its stars, out of moves with the revive offer (a draw with none on a
 * full game), a draw by repetition, black held, or red with no move it may play. True once the round is over or waits
 * on the revive gate; `revive` runs if the player takes it. A win's result waits on `celebration`.
 */
export function reportVerdict(
	round: LevelRound,
	state: RoundState,
	revive: () => void,
	celebration?: Promise<void>,
): boolean {
	switch (verdict(state)) {
		case 'won': {
			const why = stuckWin(state);
			const note = why && WIN_NOTE[why];
			round.win({
				stars: stars(state),
				...(note && { notes: [note] }),
				...(celebration && { resultAfter: celebration }),
			});
			return true;
		}
		case 'repeated':
			round.fail('objective_unmet', { notes: ['round.drawRepeat'] });
			return true;
		case 'held':
			round.fail('objective_unmet', { notes: ['round.held'] });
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
			round.fail('objective_unmet', { notes: [LOSS_NOTE[stuck(state) ?? 'checkmate']] });
			return true;
		case null:
			return false;
	}
}
