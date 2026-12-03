import { fileOf, rankOf, square } from '../../src/game/logic/xiangqi/index.ts';
import { ALL, homeOf } from './board.ts';
import { type Cast, kindOn, pickKind } from './cast.ts';
import type { Motif } from './drills.ts';
import { ANY, INVADERS } from './motifs.ts';
import { near, piece } from './recipe.ts';
import type { Rng } from './rng.ts';

/** A Soldier short of the river with the target `ahead` points straight in front of it. */
export function soldierFront(rng: Rng, cast: Cast, ahead = 1): Motif | null {
	const s = rng.pick(homeOf('red', 'soldier').filter((sq) => rankOf(sq) >= 5));
	const t = s - 9 * ahead;
	const tk = kindOn(rng, cast, 'black', ANY, t);
	return tk ? { pieces: [piece('black', tk, [t]), piece('red', 'soldier', [s])], t } : null;
}

/** A Soldier over the river with a black piece right behind it; the target is near. */
export function soldierBehind(rng: Rng, cast: Cast): Motif | null {
	const s = rng.pick(ALL.filter((sq) => rankOf(sq) >= 1 && rankOf(sq) <= 4));
	const area = near(s, 2).filter((sq) => sq !== s + 9 && rankOf(sq) <= rankOf(s));
	const tk = pickKind(rng, cast, 'black', INVADERS);
	const behind = pickKind(rng, cast, 'black', ['horse', 'cannon']);
	if (!tk || !behind) return null;
	return {
		pieces: [
			piece('black', tk, area),
			piece('red', 'soldier', [s]),
			piece('black', behind, [s + 9]),
		],
		t: s,
	};
}

/** An Elephant two diagonal points from the goal point, its eye blocked. */
export function elephantEye(rng: Rng, cast: Cast): Motif | null {
	const e = rng.pick(homeOf('red', 'elephant'));
	const [df, dr] = [rng.pick([-2, 2]), rng.pick([-2, 2])];
	const [f, r] = [fileOf(e) + df, rankOf(e) + dr];
	if (f < 0 || f > 8 || r < 5 || r > 9) return null;
	const t = square(f, r);
	const eye = square(fileOf(e) + df / 2, rankOf(e) + dr / 2);
	const side = rng.pick(['red', 'black'] as const);
	const ek = kindOn(rng, cast, side, ['soldier', 'horse', 'cannon'], eye);
	if (!ek) return null;
	return {
		pieces: [piece('red', 'elephant', [e]), piece(side, ek, [eye])],
		t,
		star: [t],
	};
}

/** The red Elephant points one jump from `sq`. */
const jumps = (sq: number) =>
	homeOf('red', 'elephant').filter(
		(to) => Math.abs(fileOf(to) - fileOf(sq)) === 2 && Math.abs(rankOf(to) - rankOf(sq)) === 2,
	);

/** An Elephant on the river bank facing a black piece across it; the goal point is two jumps off on red's side. */
export function elephantRiver(rng: Rng, cast: Cast): Motif | null {
	const e = rng.pick([square(2, 5), square(6, 5)]);
	const across = square(fileOf(e) + rng.pick([-2, 2]), 3);
	const one = jumps(e);
	const t = rng.pick(one.flatMap(jumps).filter((sq) => sq !== e && !one.includes(sq)));
	const kind = pickKind(rng, cast, 'black', INVADERS);
	if (!kind) return null;
	return {
		pieces: [piece('red', 'elephant', [e]), piece('black', kind, [across])],
		t,
		star: [t],
	};
}
