import { fileOf, rankOf, type Square, square } from '../../src/game/logic/xiangqi/index.ts';
import { lineOf } from './beginner.ts';
import { ALL, homeOf } from './board.ts';
import { type Cast, kindOn } from './cast.ts';
import { horseFrom, type Motif } from './drills.ts';
import { between, legOf } from './geometry.ts';
import { ANY, INVADERS, twoScreens } from './motifs.ts';
import { piece } from './recipe.ts';
import type { Rng } from './rng.ts';

/** A red `kind` on `from` takes `t` in one move on an empty board; the point that, filled, refuses it. */
interface Shot {
	from: Square;
	block: Square;
}

/** The shots of a red Chariot, Horse or Elephant at `t`, each with one point that blocks it. */
function shotsAt(rng: Rng, kind: 'chariot' | 'horse' | 'elephant', t: Square): Shot[] {
	if (kind === 'chariot')
		return ALL.flatMap((from) => {
			const gap = between(from, t);
			return gap?.length ? [{ from, block: rng.pick(gap) }] : [];
		});
	const froms =
		kind === 'horse'
			? horseFrom(t)
			: homeOf('red', 'elephant').filter(
					(e) => Math.abs(fileOf(e) - fileOf(t)) === 2 && Math.abs(rankOf(e) - rankOf(t)) === 2,
				);
	return froms.map((from) => ({
		from,
		block:
			kind === 'horse'
				? (legOf(from, t) as Square)
				: square((fileOf(from) + fileOf(t)) / 2, (rankOf(from) + rankOf(t)) / 2),
	}));
}

/**
 * Two red pieces of `kind` that each look able to take the target in one move: a piece on the line, leg or eye
 * of one refuses it, and the other takes. With `far`, the other first steps to where it takes from.
 */
export function twinMovers(
	rng: Rng,
	cast: Cast,
	kind: 'chariot' | 'horse' | 'elephant',
	far = false,
): Motif | null {
	const t = rng.pick(kind === 'elephant' ? homeOf('red', 'elephant') : ALL);
	const shots = shotsAt(rng, kind, t);
	if (shots.length < 2) return null;
	const stopped = rng.pick(shots);
	const free = rng.pick(shots.filter((s) => s.from !== stopped.from));
	const crossed = free.block === stopped.block || between(free.from, t)?.includes(stopped.block);
	if (free.from === stopped.block || crossed) return null;
	const side = rng.pick(['red', 'black'] as const);
	const tk = kindOn(rng, cast, 'black', INVADERS, t);
	const bk = kindOn(rng, cast, side, ANY, stopped.block);
	if (!tk || !bk) return null;
	return {
		pieces: [
			piece('black', tk, [t]),
			piece('red', kind, [stopped.from]),
			piece('red', kind, far ? shotsAt(rng, kind, free.from).map((s) => s.from) : [free.from]),
			piece(side, bk, [stopped.block]),
		],
		t,
	};
}

/** Target, screen and Cannon on one line: the Cannon takes over the screen at once. */
export function cannonShot(rng: Rng, cast: Cast): Motif | null {
	const [t = 0, s = 0, c = 0] = lineOf(rng, 3, 2);
	const side = rng.pick(['red', 'black'] as const);
	const tk = kindOn(rng, cast, 'black', ANY, t);
	const sk = kindOn(rng, cast, side, ANY, s);
	if (!tk || !sk) return null;
	return {
		pieces: [piece('black', tk, [t]), piece(side, sk, [s]), piece('red', 'cannon', [c])],
		t,
	};
}

/**
 * A black target in a corner, shut in along the edge by two black pieces. On its one open line stand a red piece,
 * one empty point and a red Chariot, which can never take. A Cannon waits across the empty point, to take over
 * the red piece.
 */
export function cornerPocket(rng: Rng, cast: Cast): Motif | null {
	const [f, r] = [rng.pick([0, 8]), rng.pick([0, 9])];
	const t = square(f, r);
	const df = f === 0 ? 1 : -1;
	const dr = r === 0 ? 1 : -1;
	const byFile = rng.int(2) === 0;
	const along = (n: number) => (byFile ? square(f, r + n * dr) : square(f + n * df, r));
	const edge = (n: number) => (byFile ? square(f + n * df, r) : square(f, r + n * dr));
	const d = 1 + rng.int(3);
	const [s, chariot] = [along(d), along(d + 2)];
	const tk = kindOn(rng, cast, 'black', ['horse', 'cannon'], t);
	// Not a Soldier: next to the target it would take it.
	const sk = kindOn(rng, cast, 'red', ['horse', 'advisor', 'elephant'], s);
	const [ak, bk] = [edge(1), edge(2)].map((sq) => kindOn(rng, cast, 'black', ANY, sq));
	if (!tk || !sk || !ak || !bk) return null;
	// A pick from one point still draws from `rng`, so each seed keeps the level it found.
	const p = rng.pick([along(d + 1)]);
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
 * Two black Soldiers side by side on red's back rank, where they move only along the rank, and a red Chariot next
 * to them. Each Soldier guards the other, so the Chariot cannot take: it steps off the rank, and a Cannon one move
 * away takes over the Soldier that stays.
 */
export function backRankPair(rng: Rng): Motif {
	const d = rng.int(2) === 0 ? 1 : -1;
	const a = (d === 1 ? 0 : 8) + d * rng.int(2);
	const at = (k: number) => square(a + k * d, 9);
	const beyond = [3, 4, 5, 6, 7, 8].filter((k) => a + k * d >= 0 && a + k * d <= 8).map(at);
	const p = rng.pick(beyond);
	const across = ALL.filter((sq) => fileOf(sq) === fileOf(p) && sq !== p);
	return {
		pieces: [
			piece('black', 'soldier', [at(0)]),
			piece('black', 'soldier', [at(1)]),
			piece('red', 'chariot', [at(2)]),
			piece('red', 'cannon', across),
		],
		t: at(0),
		// Off rank 9, where a Soldier could check it.
		redGeneral: homeOf('red', 'general').filter((sq) => rankOf(sq) < 9),
	};
}

/** A Chariot on the target's line with one black piece between them: it takes that piece first, or goes round. */
export function blockedChariot(rng: Rng, cast: Cast): Motif | null {
	const [t = 0, w = 0, c = 0] = lineOf(rng, 3, 2);
	const tk = kindOn(rng, cast, 'black', ANY, t);
	const wk = kindOn(rng, cast, 'black', ANY, w);
	if (!tk || !wk) return null;
	return {
		pieces: [piece('black', tk, [t]), piece('black', wk, [w]), piece('red', 'chariot', [c])],
		t,
	};
}

/**
 * Target, two black screens and a Cannon on one line, and a third piece on the target's other line: the Cannon
 * cannot take over two screens, and goes round to take over the one.
 */
export function screensAround(rng: Rng, cast: Cast): Motif | null {
	const motif = twoScreens(rng, cast, false);
	if (!motif) return null;
	const { t } = motif;
	const c = motif.pieces[3]?.area?.[0] as Square;
	const byFile = fileOf(t) === fileOf(c);
	const far = ALL.filter((sq) =>
		byFile
			? rankOf(sq) === rankOf(t) && Math.abs(fileOf(sq) - fileOf(t)) >= 2
			: fileOf(sq) === fileOf(t) && Math.abs(rankOf(sq) - rankOf(t)) >= 2,
	);
	const sq = rng.pick(between(t, rng.pick(far)) ?? []);
	const side = rng.pick(['red', 'black'] as const);
	const k = kindOn(rng, cast, side, ANY, sq);
	if (!k) return null;
	motif.pieces.push(piece(side, k, [sq]));
	return motif;
}
