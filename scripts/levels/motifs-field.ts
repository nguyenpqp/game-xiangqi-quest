import { fileOf, rankOf, type Square, square } from '../../src/game/logic/xiangqi/index.ts';
import { homeOf, RED_HALF } from './board.ts';
import { type Cast, homeIn, kindOn, pickKind } from './cast.ts';
import type { Motif } from './drills.ts';
import { ANY, INVADERS } from './motifs.ts';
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
