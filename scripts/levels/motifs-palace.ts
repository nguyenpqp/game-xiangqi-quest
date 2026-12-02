import { fileOf, rankOf, square } from '../../src/game/logic/xiangqi/index.ts';
import { homeOf } from './board.ts';
import type { Motif } from './drills.ts';
import { INVADERS } from './motifs.ts';
import { piece } from './recipe.ts';
import type { Rng } from './rng.ts';

/** An Advisor on a palace corner with a black piece just outside the palace, diagonally; the target two steps off. */
export function advisorEdge(rng: Rng): Motif {
	const a = rng.pick([square(3, 7), square(5, 7)]);
	const out = square(fileOf(a) + rng.pick([-1, 1]), 6);
	const far = homeOf('red', 'advisor').filter((sq) => sq !== a && sq !== square(4, 8));
	return {
		pieces: [
			piece('black', rng.pick(INVADERS), far),
			piece('red', 'advisor', [a]),
			piece('black', rng.pick(INVADERS), [out]),
		],
		t: a,
	};
}

/**
 * A black piece beside the red General on the black General's file: taking it would face the Generals.
 * The goal point is two steps off.
 */
export function generalsFace(rng: Rng): Motif {
	const bf = rng.pick([3, 5]);
	const r = 7 + rng.int(3);
	const g = square(4, r);
	const t = rng.pick(
		homeOf('red', 'general').filter(
			(sq) => Math.abs(fileOf(sq) - 4) + Math.abs(rankOf(sq) - r) === 2,
		),
	);
	return {
		pieces: [piece('black', rng.pick(INVADERS), [square(bf, r)])],
		t,
		star: [t],
		redGeneral: [g],
		blackGeneral: [square(bf, rng.int(3))],
	};
}
