import { square } from '../../src/game/logic/xiangqi/index.ts';
import { type Cast, kindOn } from './cast.ts';
import type { Motif } from './drills.ts';
import { mirrorAt } from './motifs-home.ts';
import { piece } from './recipe.ts';
import type { Rng } from './rng.ts';

/**
 * A black Horse on the edge of red's half, its legs held by two red Cannons, so it cannot move. A red Horse stands
 * one jump from it, beside a black Cannon on that jump's leg, so it goes round to the jump whose leg is free.
 */
export function legJourney(rng: Rng, cast: Cast): Motif | null {
	const right = rng.int(2) === 0;
	const at = (f: number, r: number) => square(right ? 8 - f : f, r);
	const tk = kindOn(rng, cast, 'black', ['horse'], at(0, 8));
	const lk = kindOn(rng, cast, 'black', ['cannon'], at(1, 7));
	if (!tk || !lk) return null;
	return {
		pieces: [
			piece('black', tk, [at(0, 8)]),
			piece('red', 'cannon', [at(0, 7)]),
			piece('red', 'cannon', [at(1, 8)]),
			piece('black', lk, [at(1, 7)]),
			piece('red', 'horse', [at(2, 7)]),
		],
		t: at(0, 8),
	};
}

/**
 * Two black Soldiers on red's back rank, two files apart: the target in the corner. A red Chariot stands between
 * them one rank up, a red Horse two ranks above the Chariot. The Horse comes round beside the Chariot, the Chariot
 * steps off the leg of the Horse's jump onto the target, and the Horse takes.
 */
export function chariotOnLeg(rng: Rng): Motif {
	const at = mirrorAt(rng);
	return {
		pieces: [
			piece('black', 'soldier', [at(0, 9)]),
			piece('black', 'soldier', [at(2, 9)]),
			piece('red', 'chariot', [at(1, 8)]),
			piece('red', 'horse', [at(1, 6)]),
		],
		t: at(0, 9),
	};
}
