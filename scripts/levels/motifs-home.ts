import { fileOf, rankOf, square } from '../../src/game/logic/xiangqi/index.ts';
import { ALL, homeOf, RED_HALF } from './board.ts';
import type { Motif } from './drills.ts';
import { ANY, INVADERS, kindOn } from './motifs.ts';
import { near, piece } from './recipe.ts';
import type { Rng } from './rng.ts';

/** A Soldier short of the river with the target right in front of it. */
export function soldierFront(rng: Rng): Motif | null {
	const s = rng.pick(homeOf('red', 'soldier').filter((sq) => rankOf(sq) >= 5));
	const t = s - 9;
	const tk = kindOn(rng, 'black', ANY, t);
	return tk ? { pieces: [piece('black', tk, [t]), piece('red', 'soldier', [s])], t } : null;
}

/** A Soldier over the river with a black piece right behind it; the target is near. */
export function soldierBehind(rng: Rng): Motif | null {
	const s = rng.pick(ALL.filter((sq) => rankOf(sq) >= 1 && rankOf(sq) <= 4));
	const area = near(s, 2).filter((sq) => sq !== s + 9 && rankOf(sq) <= rankOf(s));
	return {
		pieces: [
			piece('black', rng.pick(INVADERS), area),
			piece('red', 'soldier', [s]),
			piece('black', rng.pick(['horse', 'cannon'] as const), [s + 9]),
		],
		t: s,
	};
}

/** An Elephant two diagonal points from the goal point, its eye blocked. */
export function elephantEye(rng: Rng): Motif | null {
	const e = rng.pick(homeOf('red', 'elephant'));
	const [df, dr] = [rng.pick([-2, 2]), rng.pick([-2, 2])];
	const [f, r] = [fileOf(e) + df, rankOf(e) + dr];
	if (f < 0 || f > 8 || r < 5 || r > 9) return null;
	const t = square(f, r);
	const eye = square(fileOf(e) + df / 2, rankOf(e) + dr / 2);
	const side = rng.pick(['red', 'black'] as const);
	const ek = kindOn(rng, side, ['soldier', 'horse', 'cannon'], eye);
	if (!ek) return null;
	return {
		pieces: [piece('red', 'elephant', [e]), piece(side, ek, [eye])],
		t,
		star: [t],
	};
}

/** An Elephant on the river bank facing a black piece across it; the target is on red's side. */
export function elephantRiver(rng: Rng): Motif {
	const e = rng.pick([square(2, 5), square(6, 5)]);
	const across = square(fileOf(e) + rng.pick([-2, 2]), 3);
	const area = near(e, 2).filter((sq) => RED_HALF.includes(sq));
	return {
		pieces: [
			piece('black', rng.pick(INVADERS), area),
			piece('red', 'elephant', [e]),
			piece('black', rng.pick(INVADERS), [across]),
		],
		t: e,
	};
}

/** An Advisor on a palace corner with a black piece just outside the palace, diagonally. */
export function advisorEdge(rng: Rng): Motif {
	const a = rng.pick([square(3, 7), square(5, 7)]);
	const out = square(fileOf(a) + rng.pick([-1, 1]), 6);
	return {
		pieces: [
			piece(
				'black',
				rng.pick(INVADERS),
				near(a, 1).filter((sq) => rankOf(sq) >= 7),
			),
			piece('red', 'advisor', [a]),
			piece('black', rng.pick(INVADERS), [out]),
		],
		t: a,
	};
}

/** The red General on the centre file behind an Advisor that a black Chariot faces; a red Chariot hunts. */
export function advisorShield(rng: Rng): Motif {
	const t = rng.pick(RED_HALF);
	return {
		pieces: [
			piece('black', rng.pick(INVADERS), near(t, 0)),
			piece('red', 'advisor', [square(4, 8)]),
			piece('black', 'chariot', [square(4, 3 + rng.int(4))]),
			piece('red', 'chariot', near(t, 4)),
		],
		t,
		redGeneral: [square(4, 9)],
	};
}

/** A black piece beside the red General on the black General's file: taking it would face the Generals. */
export function generalsFace(rng: Rng): Motif {
	const bf = rng.pick([3, 5]);
	const gf = 4;
	const r = 7 + rng.int(3);
	const g = square(gf, r);
	return {
		pieces: [
			piece(
				'black',
				rng.pick(INVADERS),
				near(g, 1).filter((sq) => sq !== square(bf, r)),
			),
			piece('black', rng.pick(INVADERS), [square(bf, r)]),
		],
		t: g,
		redGeneral: [g],
		blackGeneral: [square(bf, rng.int(3))],
	};
}
