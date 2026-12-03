import { fileOf, rankOf, square } from '../../src/game/logic/xiangqi/index.ts';
import { ALL } from './board.ts';
import { type Cast, kindOn } from './cast.ts';
import type { Motif } from './drills.ts';
import { between } from './geometry.ts';
import { piece } from './recipe.ts';
import type { Rng } from './rng.ts';

/**
 * A black Soldier in a corner of red's back rank, shut in along the edge by two black Soldiers. On its one open
 * line stand a red wall (a Soldier or a Cannon), one empty point and a red Chariot, which can never take. A Cannon
 * waits across the empty point, to take over the wall. A Soldier wall walks along the line and never opens it in time.
 */
export function pocketShot(rng: Rng, cast: Cast): Motif | null {
	const f = rng.pick([0, 8]);
	const t = square(f, 9);
	const df = f === 0 ? 1 : -1;
	const byFile = rng.int(2) === 0;
	const along = (n: number) => (byFile ? square(f, 9 - n) : square(f + n * df, 9));
	const edge = (n: number) => (byFile ? square(f + n * df, 9) : square(f, 9 - n));
	const d = 1 + rng.int(3);
	const [s, p, chariot] = [along(d), along(d + 1), along(d + 2)];
	const tk = kindOn(rng, cast, 'black', ['soldier'], t);
	const sk = kindOn(rng, cast, 'red', ['soldier', 'cannon'], s);
	const [ak, bk] = [edge(1), edge(2)].map((sq) => kindOn(rng, cast, 'black', ['soldier'], sq));
	if (!tk || !sk || !ak || !bk) return null;
	const across = ALL.filter((sq) =>
		byFile ? rankOf(sq) === rankOf(p) && sq !== p : fileOf(sq) === fileOf(p) && sq !== p,
	);
	return {
		pieces: [
			piece('black', tk, [t]),
			piece('red', sk, [s]),
			piece('red', 'chariot', [chariot]),
			piece('black', ak, [edge(1)]),
			piece('black', bk, [edge(2)]),
			piece('red', 'cannon', across),
		],
		t,
	};
}

/**
 * The star off the Cannon's lines. A Soldier stands on one of the two ways round, so that way the Cannon cannot jump
 * to the empty point; it takes the other way.
 */
export function soldierWall(rng: Rng, cast: Cast): Motif | null {
	const [c, g] = [rng.pick(ALL), rng.pick(ALL)];
	if (fileOf(c) === fileOf(g) || rankOf(c) === rankOf(g)) return null;
	const corner = rng.int(2) === 0 ? square(fileOf(g), rankOf(c)) : square(fileOf(c), rankOf(g));
	const w = rng.pick([...(between(c, corner) ?? []), corner, ...(between(corner, g) ?? [])]);
	const side = rng.pick(['red', 'black'] as const);
	const wk = kindOn(rng, cast, side, ['soldier'], w);
	if (!wk) return null;
	return { pieces: [piece(side, wk, [w]), piece('red', 'cannon', [c])], t: g, star: [g] };
}

/**
 * Two black Soldiers short of the river on one rank, a red Soldier inside each, and between them the fork point. A
 * Cannon on the fork point's file steps onto it and attacks both. A red Soldier deep in the palace boxes the black
 * General in its corner, so black must step a Soldier forward each turn: two steps take it onto the rank of a red
 * Chariot.
 */
export function rankFork(rng: Rng, cast: Cast): Motif | null {
	if (!cast.black.has('soldier') || !cast.red.has('soldier')) return null;
	const r = 3;
	const a = 2 * rng.int(2);
	const b = 6 + 2 * rng.int(2);
	// Three files in order between the prey, each screen two points clear of its prey: a Soldier takes sideways.
	const picked: number[] = [];
	for (let x = a + 2, left = b - a - 3; left > 0; x++, left--)
		if (rng.int(left) < 3 - picked.length) picked.push(x);
	const [sa = 0, f = 0, sb = 0] = picked;
	const fork = square(f, r);
	return {
		pieces: [
			piece('black', 'soldier', [square(a, r)]),
			piece('black', 'soldier', [square(b, r)]),
			piece('red', 'soldier', [square(sa, r)]),
			piece('red', 'soldier', [square(sb, r)]),
			piece('red', 'soldier', [square(4, 1)]),
			piece(
				'red',
				'cannon',
				ALL.filter((sq) => fileOf(sq) === f && sq !== fork),
			),
			piece(
				'red',
				'chariot',
				ALL.filter((sq) => rankOf(sq) === r + 2),
			),
		],
		t: fork,
		blackGeneral: [square(3, 0), square(5, 0)],
	};
}
