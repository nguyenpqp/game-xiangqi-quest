import { fileOf, rankOf, type Square, square } from '../../src/game/logic/xiangqi/index.ts';
import { ALL, homeOf, type Placement } from './board.ts';
import { type Cast, kindOn } from './cast.ts';
import type { Motif } from './drills.ts';
import { between } from './geometry.ts';
import { INVADERS } from './motifs.ts';
import { advisorSteps, generalSteps, mirrorAt, ringOf, soldierReach } from './motifs-home.ts';
import { piece } from './recipe.ts';
import type { Rng } from './rng.ts';

const PALACE = homeOf('red', 'general');
const onFile = (file: number) => homeOf('black', 'general').filter((sq) => fileOf(sq) === file);
/** The points of `t`'s file on black's side of it: kept open, the Generals face across `t`. */
const openAbove = (t: Square): Square[] =>
	ALL.filter((sq) => fileOf(sq) === fileOf(t) && rankOf(sq) < rankOf(t));

/**
 * Black at home before the facing rule is taught: its General on the middle of its back rank between its two
 * Advisors, so it keeps to the middle file for a reply, and a black Soldier on that file, so no red General step
 * faces it.
 */
const HOME: Placement[] = [
	piece('black', 'advisor', [square(3, 0)]),
	piece('black', 'advisor', [square(5, 0)]),
	piece('black', 'soldier', [square(4, 3)]),
];
const HOME_GENERAL = [square(4, 0)];

/** The red General and the goal point `n` steps off in the palace, black at home. */
export function generalStar(rng: Rng, n: number): Motif | null {
	const g = rng.pick(PALACE);
	const t = rng.pick([null, ...ringOf(generalSteps, g, n)]);
	if (t === null) return null;
	return { pieces: HOME, t, star: [t], redGeneral: [g], blackGeneral: HOME_GENERAL };
}

/** A black invader `n` steps from the red General, black at home; a black Soldier does not attack the General. */
export function generalPrey(rng: Rng, cast: Cast, n: number): Motif | null {
	const g = rng.pick(PALACE);
	const t = rng.pick([null, ...ringOf(generalSteps, g, n)]);
	if (t === null) return null;
	const kind = kindOn(rng, cast, 'black', INVADERS, t);
	if (!kind || (kind === 'soldier' && soldierReach(t).includes(g))) return null;
	return {
		pieces: [piece('black', kind, [t]), ...HOME],
		t,
		redGeneral: [g],
		blackGeneral: HOME_GENERAL,
	};
}

/**
 * A black Horse on a palace corner of red's back rank, its legs shut by a red Elephant and a black Horse or Cannon:
 * the red General steps onto the last leg, then takes it. Black at home.
 */
export function generalPen(rng: Rng, cast: Cast): Motif | null {
	const at = mirrorAt(rng);
	const leg = kindOn(rng, cast, 'black', ['horse', 'cannon'], at(4, 9));
	if (!leg) return null;
	const pieces = [
		piece('black', 'horse', [at(3, 9)]),
		piece('red', 'elephant', [at(2, 9)]),
		piece('black', leg, [at(4, 9)]),
		...HOME,
	];
	return { pieces, t: at(3, 9), redGeneral: [at(3, 7), at(4, 8)], blackGeneral: HOME_GENERAL };
}

/**
 * A black Horse or Cannon beside the red General, on the file of the black General with nothing between them:
 * the red General may not take it. A red Advisor or Chariot, at random, takes it in `n`: from a point that reaches it, or,
 * in 2, from a point that does not.
 */
export function facingPrey(rng: Rng, cast: Cast, n: number): Motif | null {
	const taker = rng.pick(['advisor', 'chariot'] as const);
	const at = mirrorAt(rng);
	const r = 7 + rng.int(3);
	const [t, g] = [at(3, r), at(4, r)];
	const kind = kindOn(rng, cast, 'black', ['horse', 'cannon'], t);
	if (!kind) return null;
	const open = openAbove(t);
	const reaches =
		taker === 'advisor'
			? advisorSteps(t)
			: ALL.filter((sq) => between(sq, t)?.every((b) => b !== g && !open.includes(b)) ?? false);
	const from =
		n === 1
			? reaches
			: taker === 'advisor'
				? ringOf(advisorSteps, t, n)
				: ALL.filter((sq) => sq !== t && !reaches.includes(sq) && !open.includes(sq));
	const starts = from.filter((sq) => sq !== g && !open.includes(sq));
	if (!starts.length) return null;
	return {
		pieces: [piece('black', kind, [t]), piece('red', taker, starts)],
		t,
		redGeneral: [g],
		blackGeneral: onFile(fileOf(t)),
	};
}

/**
 * A black Horse on a palace corner of red's back rank, beside the red General, on the black General's open file:
 * the red General may not take it. A red Elephant and two black pieces shut its legs and landing points. A red
 * Soldier across the river beside that file steps in between the Generals, then the red General takes.
 */
export function facingBlock(rng: Rng, cast: Cast): Motif | null {
	const at = mirrorAt(rng);
	const t = at(3, 9);
	const left = kindOn(rng, cast, 'black', ['soldier', 'horse', 'cannon'], at(2, 7));
	const right = kindOn(rng, cast, 'black', ['horse', 'cannon'], at(4, 7));
	if (!left || !right) return null;
	const pieces = [
		piece('black', 'horse', [t]),
		piece('red', 'elephant', [at(2, 9)]),
		piece('black', left, [at(2, 7)]),
		piece('black', right, [at(4, 7)]),
		piece('red', 'soldier', [at(2, 3), at(2, 4), at(4, 3), at(4, 4)]),
	];
	return { pieces, t, redGeneral: [at(4, 9)], blackGeneral: onFile(fileOf(t)) };
}

/**
 * A black Horse between the Generals on one open file, right above the red General: it may not leave the file,
 * and the red General may not take it. A red Advisor or Chariot takes it in 2.
 */
export function facingPin(rng: Rng, cast: Cast): Motif | null {
	const at = mirrorAt(rng);
	const r = 7 + rng.int(2);
	const [t, g] = [at(3, r), at(3, r + 1)];
	const taker = rng.pick(['advisor', 'chariot'] as const);
	if (!cast.black.has('horse')) return null;
	const open = openAbove(t);
	const from =
		taker === 'advisor'
			? ringOf(advisorSteps, t, 2)
			: ALL.filter((sq) => sq !== t && !open.includes(sq) && between(sq, t) === null);
	const starts = from.filter((sq) => sq !== g);
	if (!starts.length) return null;
	return {
		pieces: [piece('black', 'horse', [t]), piece('red', taker, starts)],
		t,
		redGeneral: [g],
		blackGeneral: onFile(fileOf(t)),
	};
}
