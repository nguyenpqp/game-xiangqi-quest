import { fileOf, rankOf, type Square, square } from '../../src/game/logic/xiangqi/index.ts';
import { ALL, homeOf } from './board.ts';
import { type Cast, homeIn, kindOn, pickKind } from './cast.ts';
import { horseFrom, type Motif } from './drills.ts';
import { between } from './geometry.ts';
import { INVADERS } from './motifs.ts';
import { piece } from './recipe.ts';
import type { Rng } from './rng.ts';

/** An Advisor on a palace corner with a black piece just outside the palace, diagonally; the target two steps off. */
export function advisorEdge(rng: Rng, cast: Cast): Motif | null {
	const a = rng.pick([square(3, 7), square(5, 7)]);
	const out = square(fileOf(a) + rng.pick([-1, 1]), 6);
	const far = homeOf('red', 'advisor').filter((sq) => sq !== a && sq !== square(4, 8));
	const tk = pickKind(rng, cast, 'black', INVADERS);
	const outside = pickKind(rng, cast, 'black', INVADERS);
	if (!tk || !outside) return null;
	return {
		pieces: [piece('black', tk, far), piece('red', 'advisor', [a]), piece('black', outside, [out])],
		t: a,
	};
}

/**
 * A black piece beside the red General on the black General's file: taking it would face the Generals.
 * The goal point is `steps` steps off; null when the palace has no such point.
 */
export function generalsFace(rng: Rng, cast: Cast, steps: number): Motif | null {
	const bf = rng.pick([3, 5]);
	const r = 7 + rng.int(3);
	const g = square(4, r);
	const spots = homeOf('red', 'general').filter(
		(sq) => Math.abs(fileOf(sq) - 4) + Math.abs(rankOf(sq) - r) === steps,
	);
	if (spots.length === 0) return null;
	const t = rng.pick(spots);
	const kind = pickKind(rng, cast, 'black', INVADERS);
	if (!kind) return null;
	return {
		pieces: [piece('black', kind, [square(bf, r)])],
		t,
		star: [t],
		redGeneral: [g],
		blackGeneral: [square(bf, rng.int(3))],
	};
}

/** A red Horse pinned to its General by a black Chariot on their file, the target one Horse jump off that file. */
export function horsePinned(rng: Rng, cast: Cast): Motif | null {
	const g = rng.pick(homeOf('red', 'general'));
	const h = g - 9 * (1 + rng.int(2));
	const c = h - 9 * (2 + rng.int(3));
	const t = rng.pick(horseFrom(h).filter((sq) => fileOf(sq) !== fileOf(h)));
	const tk = kindOn(rng, cast, 'black', INVADERS, t);
	if (!tk) return null;
	return {
		pieces: [piece('black', tk, [t]), piece('red', 'horse', [h]), piece('black', 'chariot', [c])],
		t,
		redGeneral: [g],
	};
}

/** The points on the file and rank of `sq`, but `sq`. */
const lineThrough = (sq: Square): Square[] => ALL.filter((s) => between(s, sq) !== null);

const apart = (a: Square, b: Square, d: number): boolean =>
	Math.abs(fileOf(a) - fileOf(b)) === d && Math.abs(rankOf(a) - rankOf(b)) === d;

/** Two black invaders at home: one an Advisor step from a red Advisor, one an Elephant jump from a red Elephant. */
export function homeInvaders(rng: Rng, cast: Cast): Motif | null {
	const a = rng.pick(homeOf('red', 'advisor'));
	const e = rng.pick(homeOf('red', 'elephant'));
	const ta = rng.pick(homeOf('red', 'advisor').filter((sq) => apart(sq, a, 1)));
	const te = rng.pick(homeOf('red', 'elephant').filter((sq) => apart(sq, e, 2)));
	const ak = kindOn(rng, cast, 'black', INVADERS, ta);
	const ek = kindOn(rng, cast, 'black', INVADERS, te);
	if (!ak || !ek) return null;
	return {
		pieces: [
			piece('black', ak, [ta]),
			piece('black', ek, [te]),
			piece('red', 'advisor', [a]),
			piece('red', 'elephant', [e]),
		],
		t: ta,
	};
}

/** A Cannon and the target on one line through an empty palace point: an Advisor steps onto it as the screen. */
export function advisorScreen(rng: Rng, cast: Cast): Motif | null {
	const s = rng.pick(homeOf('red', 'advisor'));
	const a = rng.pick(homeOf('red', 'advisor').filter((sq) => apart(sq, s, 1)));
	const line = lineThrough(s);
	const t = rng.pick(line);
	const across = line.filter((sq) => between(t, sq)?.includes(s));
	const tk = kindOn(rng, cast, 'black', INVADERS, t);
	if (!across.length || !tk) return null;
	return {
		pieces: [piece('black', tk, [t]), piece('red', 'advisor', [a]), piece('red', 'cannon', across)],
		t,
	};
}

/** The points a black piece of each kind checks a red General on `g` from, on an empty board. */
const CHECKS_FROM = {
	chariot: lineThrough,
	horse: horseFrom,
	// A black Soldier past the river steps down the board or sideways.
	soldier: (g: Square) => [g - 9, g - 1, g + 1],
} as const;

type CheckerKind = keyof typeof CHECKS_FROM;

/** A point a black `kind` checks a red General on `g` from; null when the kind may stand on no such point. */
function checker(rng: Rng, cast: Cast, g: Square, kind: CheckerKind): Square | null {
	const at = CHECKS_FROM[kind](g).filter((sq) => homeIn(cast, 'black', kind).includes(sq));
	return at.length ? rng.pick(at) : null;
}

/**
 * The red General in check from a black piece, the checker first. On 'capture' a red Chariot stands on a line to
 * the checker, the target; on 'step' the goal point is one or two steps off in the palace.
 */
export function generalInCheck(
	rng: Rng,
	cast: Cast,
	way: 'capture' | 'step' | 'any',
): Motif | null {
	const g = rng.pick(homeOf('red', 'general'));
	const kind = pickKind(rng, cast, 'black', Object.keys(CHECKS_FROM) as CheckerKind[]);
	if (!kind) return null;
	const c = checker(rng, cast, g, kind);
	if (c === null) return null;
	const pieces = [piece('black', kind, [c])];
	if (way === 'capture') pieces.push(piece('red', 'chariot', lineThrough(c)));
	if (way !== 'step') return { pieces, t: c, redGeneral: [g] };
	const t = rng.pick(
		homeOf('red', 'general').filter((sq) => {
			const d = Math.abs(fileOf(sq) - fileOf(g)) + Math.abs(rankOf(sq) - rankOf(g));
			return d === 1 || d === 2;
		}),
	);
	return { pieces, t, star: [t], redGeneral: [g] };
}

/** A Horse pinned as in `horsePinned`, and a black Horse or Soldier that checks the red General besides. */
export function pinnedInCheck(rng: Rng, cast: Cast): Motif | null {
	const pin = horsePinned(rng, cast);
	const g = pin?.redGeneral?.[0];
	if (!pin || g === undefined) return null;
	const kind = pickKind(rng, cast, 'black', ['horse', 'soldier'] as const);
	if (!kind) return null;
	const c = checker(rng, cast, g, kind);
	if (c === null) return null;
	return { ...pin, pieces: [...pin.pieces, piece('black', kind, [c])] };
}
