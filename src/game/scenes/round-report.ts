import type { LevelRound } from '@zp/nibble';
import { type RoundState, stars, verdict } from '../logic/round-state';

/**
 * Tells the kit how the round stands: a win with its stars, out of moves with the revive offer, or red with no legal
 * move. True once the round is over or waits on the revive gate; `revive` runs if the player takes it. A win's
 * result waits on `celebration`.
 */
export function reportVerdict(
	round: LevelRound,
	state: RoundState,
	revive: () => void,
	celebration?: Promise<void>,
): boolean {
	switch (verdict(state)) {
		case 'won':
			round.win({ stars: stars(state), ...(celebration && { resultAfter: celebration }) });
			return true;
		case 'outOfMoves':
			round.fail('out_of_resource', {
				label: 'round.revive',
				revive,
				notes: ['assist.lostOutOfMoves'],
			});
			return true;
		case 'mated':
			round.fail('objective_unmet');
			return true;
		case null:
			return false;
	}
}
