import { rankOf, type Square } from '../../src/game/logic/xiangqi/index.ts';
import { homeOf, RED_HALF } from './board.ts';
import { type Cast, homeIn, kindOn } from './cast.ts';
import type { Motif } from './drills.ts';
import { ANY } from './motifs.ts';
import { piece } from './recipe.ts';
import type { Rng } from './rng.ts';

/** A Soldier short of the river and the point `ahead` steps straight in front of it: the reach goal. */
export function soldierAhead(rng: Rng, ahead: number): Motif {
	const s = rng.pick(homeOf('red', 'soldier').filter((sq) => rankOf(sq) >= 5));
	const t = s - 9 * ahead;
	return { pieces: [piece('red', 'soldier', [s])], t, star: [t] };
}

/** A Soldier short of the river with a target of `kinds` `ahead` points straight in front of it. */
export function soldierFront(rng: Rng, cast: Cast, ahead = 1, kinds = ANY): Motif | null {
	const s = rng.pick(homeOf('red', 'soldier').filter((sq) => rankOf(sq) >= 5));
	const t = s - 9 * ahead;
	const tk = kindOn(rng, cast, 'black', kinds, t);
	return tk ? { pieces: [piece('black', tk, [t]), piece('red', 'soldier', [s])], t } : null;
}

/**
 * A black Soldier right behind a red Soldier over the river, which can never step back onto it, and a second red
 * Soldier that starts on `from(t)`. With `below`, a third red Soldier waits two points under the target, to take
 * it if it steps forward.
 */
export function soldierBehind(
	rng: Rng,
	cast: Cast,
	from: (t: Square) => readonly Square[],
	below = false,
): Motif | null {
	const spots = homeIn(cast, 'black', 'soldier');
	if (!spots.length) return null;
	const t = rng.pick(spots);
	const area = from(t).filter((sq) => sq !== t - 9 && sq !== t + 9);
	return {
		pieces: [
			piece('black', 'soldier', [t]),
			piece('red', 'soldier', [t - 9]),
			piece('red', 'soldier', area),
			...(below ? [piece('red', 'soldier', [t + 18])] : []),
		],
		t,
	};
}

/**
 * A black Soldier over the river that can only run along its rank: on red's back rank, or with a second black
 * Soldier on its forward point. A red Chariot anywhere.
 */
export function rankRunner(rng: Rng, cast: Cast): Motif | null {
	if (!cast.blackMoves.has('soldier')) return null;
	const t = rng.pick(RED_HALF);
	const front = rankOf(t) < 9 ? [piece('black', 'soldier', [t + 9])] : [];
	return { pieces: [piece('black', 'soldier', [t]), ...front, piece('red', 'chariot')], t };
}
