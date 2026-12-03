import {
	fileOf,
	type Kind,
	rankOf,
	type Square,
	square,
} from '../../src/game/logic/xiangqi/index.ts';
import { ALL, homeOf } from './board.ts';
import { type Cast, kindOn } from './cast.ts';
import type { Motif } from './drills.ts';
import { INVADERS } from './motifs.ts';
import { generals, mirror, ringOf, soldierReach, soldierWalls, walkOf } from './motifs-home.ts';
import { homeInvaders } from './motifs-palace.ts';
import { piece } from './recipe.ts';
import type { Rng } from './rng.ts';

const POINTS = homeOf('red', 'elephant');
const onBank = (sq: Square): boolean => rankOf(sq) === 5;

/** The red Elephant points one jump from `sq`. */
export const jumpsOf = (sq: Square): Square[] =>
	POINTS.filter(
		(to) => Math.abs(fileOf(to) - fileOf(sq)) === 2 && Math.abs(rankOf(to) - rankOf(sq)) === 2,
	);

const eyeOf = (a: Square, b: Square): Square =>
	square((fileOf(a) + fileOf(b)) / 2, (rankOf(a) + rankOf(b)) / 2);

/** Every eye of the points an Elephant may stand on: kept free, so no jump of it meets the eye rule. */
const eyesOf = (points: readonly Square[]): Square[] =>
	points.flatMap((p) => jumpsOf(p).map((to) => eyeOf(p, to)));

/** An Elephant off the river bank and the goal point `n` jumps away, every walk to it off the bank too. */
export function elephantStar(rng: Rng, n: number): Motif | null {
	const e = rng.pick(POINTS.filter((sq) => !onBank(sq)));
	const t = rng.pick([null, ...ringOf(jumpsOf, e, n)]);
	if (t === null) return null;
	const walk = walkOf(jumpsOf, e, t, n);
	if (walk.some(onBank)) return null;
	const g = generals(rng, eyesOf(walk));
	return g && { pieces: [piece('red', 'elephant', [e])], t, star: [t], ...g };
}

/**
 * A black invader `n` jumps from an Elephant off the bank. Taken in 2, it is a black Soldier that its own Soldiers
 * hem in. With `blocked`, a second Elephant stands one jump from it, its eye blocked: the first goes round.
 */
export function elephantPrey(rng: Rng, cast: Cast, n: number, blocked = false): Motif | null {
	const t = rng.pick(POINTS);
	const near = jumpsOf(t).filter((sq) => !onBank(sq));
	const twin = blocked ? rng.pick([null, ...near]) : undefined;
	if (twin === null) return null;
	const skip = twin === undefined ? [] : [twin];
	const e = rng.pick([null, ...ringOf(jumpsOf, t, n, skip).filter((sq) => !onBank(sq))]);
	if (e === null) return null;
	const walk = walkOf(jumpsOf, e, t, n, skip);
	if (walk.some(onBank)) return null;
	const kind: Kind | null = n === 1 ? kindOn(rng, cast, 'black', INVADERS, t) : 'soldier';
	if (!kind || !cast.blackMoves.has(kind)) return null;
	const pieces = [piece('black', kind, [t]), piece('red', 'elephant', [e])];
	if (n > 1) pieces.push(...soldierWalls(t));
	const busy = eyesOf(walk);
	if (twin !== undefined) {
		const eye = eyeOf(twin, t);
		const ek = kindOn(rng, cast, rng.pick(['red', 'black'] as const), INVADERS, eye);
		if (!ek) return null;
		pieces.push(piece('red', 'elephant', [twin]), piece('black', ek, [eye]));
		busy.push(...eyesOf([twin]).filter((sq) => sq !== eye));
	}
	const g = generals(rng, busy);
	return g && { pieces, t, ...g };
}

/**
 * An Elephant on the river bank aims at a black piece just across: the river refuses it, and a red Chariot takes
 * it in `n`. Taken in 2, the target is a black Soldier with a black piece on its forward point.
 */
export function acrossRiver(rng: Rng, cast: Cast, n: number): Motif | null {
	const e = rng.pick(POINTS.filter(onBank));
	const t = square(fileOf(e) + rng.pick([-2, 2]), 3);
	const kind = n === 1 ? kindOn(rng, cast, 'black', INVADERS, t) : 'soldier';
	const front = n === 1 ? null : kindOn(rng, cast, 'black', ['horse', 'cannon', 'chariot'], t + 9);
	if (!kind || (n > 1 && !front)) return null;
	const lines = ALL.filter(
		(sq) => sq !== t && (fileOf(sq) === fileOf(t) || rankOf(sq) === rankOf(t)),
	);
	const chariot = n === 1 ? lines : ALL.filter((sq) => !lines.includes(sq));
	const pieces = [
		piece('black', kind, [t]),
		piece('red', 'elephant', [e]),
		...(front ? [piece('black', front, [t + 9])] : []),
		piece(
			'red',
			'chariot',
			chariot.filter((sq) => sq !== e),
		),
	];
	const g = generals(rng, []);
	return g && { pieces, t, ...g };
}

/**
 * A black Cannon hemmed in on an Elephant point of red's back rank aims over one piece at a red Horse four points
 * off. The Elephant's one key jump guards both: it takes the Cannon, or takes it back on the Horse's point. A red
 * Cannon stands on the file point above the black one, where no black piece could step into the jump's eye, and a
 * black Soldier blocks one more eye of that jump.
 */
export function elephantGuard(rng: Rng): Motif | null {
	const flip = mirror(rng);
	const at = (f: number, r: number) => flip(square(f, r));
	const along = rng.int(2) === 0;
	const [t, m, above] = [at(2, 9), at(4, 7), at(2, 8)];
	// Along the back rank a black Soldier is the screen; up the file the red Cannon is.
	const [prey, blacks, path] = along
		? [at(6, 9), [at(1, 9), at(3, 9)], [at(4, 9), at(5, 9)]]
		: [at(2, 5), [at(1, 9), at(3, 9)], [at(2, 7), at(2, 6)]];
	// A start on the Cannon's file is shot over the red Cannon.
	const e = rng.pick(along ? [at(6, 5)] : [at(6, 9), at(6, 5)]);
	const eyes = [at(3, 6), at(5, 6)].filter((sq) => sq !== eyeOf(m, e) && sq !== eyeOf(m, prey));
	const eye = rng.pick([null, ...eyes]);
	if (eye === null) return null;
	const soldiers = [...blacks, eye];
	const pieces = [
		piece('black', 'cannon', [t]),
		piece('red', 'elephant', [e]),
		piece('red', 'horse', [prey]),
		piece('red', 'cannon', [above]),
		...soldiers.map((sq) => piece('black', 'soldier', [sq])),
	];
	const busy = [m, eyeOf(m, t), eyeOf(m, prey), ...path, ...soldiers.flatMap(soldierReach)];
	const g = generals(rng, busy);
	return g && { pieces, t, ...g };
}

/** A black invader a jump from an Elephant whose eye is blocked: the Elephant goes round. */
export function blockedPrey(rng: Rng, cast: Cast): Motif | null {
	const t = rng.pick(POINTS);
	const e = rng.pick(jumpsOf(t));
	const eye = eyeOf(e, t);
	const kind = kindOn(rng, cast, 'black', INVADERS, t);
	const side = rng.pick(['red', 'black'] as const);
	const ek = kindOn(rng, cast, side, ['soldier', 'horse', 'cannon'], eye);
	if (!kind || !ek) return null;
	const pieces = [piece('black', kind, [t]), piece('red', 'elephant', [e]), piece(side, ek, [eye])];
	const g = generals(rng, []);
	return g && { pieces, t, ...g };
}

/**
 * Two black invaders at home, one an Advisor step and one an Elephant jump from red's (`homeInvaders`), and a piece
 * on another eye of the red Elephant, so its walk meets the eye rule.
 */
export function homeGuards(rng: Rng, cast: Cast): Motif | null {
	const home = homeInvaders(rng, cast);
	const [, prey, , elephant] = home?.pieces ?? [];
	const e = elephant?.area?.[0];
	const te = prey?.area?.[0];
	if (!home || e === undefined || te === undefined) return null;
	const eye = rng.pick([
		null,
		...jumpsOf(e)
			.filter((to) => to !== te)
			.map((to) => eyeOf(e, to)),
	]);
	const side = rng.pick(['red', 'black'] as const);
	const kind = eye === null ? null : kindOn(rng, cast, side, ['soldier', 'horse', 'cannon'], eye);
	if (eye === null || !kind) return null;
	const busy = [eye, ...home.pieces.flatMap((p) => p.area ?? []), ...eyesOf([e])];
	const g = generals(rng, busy);
	return g && { ...home, pieces: [...home.pieces, piece(side, kind, [eye])], ...g };
}
