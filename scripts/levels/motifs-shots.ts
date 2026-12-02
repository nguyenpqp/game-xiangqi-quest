import { fileOf, rankOf, type Square, square } from '../../src/game/logic/xiangqi/index.ts';
import { lineOf } from './beginner.ts';
import { ALL, homeOf, rect } from './board.ts';
import { horseFrom, type Motif } from './drills.ts';
import { between, legOf } from './geometry.ts';
import { ANY, INVADERS, kindOn, twoScreens } from './motifs.ts';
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
	const tk = kindOn(rng, 'black', INVADERS, t);
	const bk = kindOn(rng, side, ANY, stopped.block);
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
export function cannonShot(rng: Rng): Motif | null {
	const [t = 0, s = 0, c = 0] = lineOf(rng, 3, 2);
	const side = rng.pick(['red', 'black'] as const);
	const tk = kindOn(rng, 'black', ANY, t);
	const sk = kindOn(rng, side, ANY, s);
	if (!tk || !sk) return null;
	return {
		pieces: [piece('black', tk, [t]), piece(side, sk, [s]), piece('red', 'cannon', [c])],
		t,
	};
}

/**
 * A black target in a corner, shut in along the edge by two black pieces. On its one open line stand a red piece
 * and behind it a red Chariot, which can never take. With `gap`, one point lies between them and a Cannon waits
 * across it, to take over the red piece; without, the Cannon waits further off and can use that piece only once
 * the Chariot steps off the line.
 */
export function cornerPocket(rng: Rng, gap: boolean): Motif | null {
	const [f, r] = [rng.pick([0, 8]), rng.pick([0, 9])];
	const t = square(f, r);
	const df = f === 0 ? 1 : -1;
	const dr = r === 0 ? 1 : -1;
	const byFile = rng.int(2) === 0;
	const along = (n: number) => (byFile ? square(f, r + n * dr) : square(f + n * df, r));
	const edge = (n: number) => (byFile ? square(f + n * df, r) : square(f, r + n * dr));
	const d = 1 + rng.int(3);
	const [s, chariot] = [along(d), along(d + (gap ? 2 : 1))];
	const far = gap
		? [along(d + 1)]
		: Array.from({ length: 4 }, (_, i) => along(d + 3 + i)).filter((sq) => ALL.includes(sq));
	const tk = kindOn(rng, 'black', ['horse', 'cannon'], t);
	// Not a Soldier: next to the target it would take it.
	const sk = kindOn(rng, 'red', ['horse', 'advisor', 'elephant'], s);
	const [ak, bk] = [edge(1), edge(2)].map((sq) => kindOn(rng, 'black', ANY, sq));
	if (!tk || !sk || !ak || !bk || !far.length) return null;
	const p = rng.pick(far);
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

/** A Chariot on the target's line with one black piece between them: it takes that piece first, or goes round. */
export function blockedChariot(rng: Rng): Motif | null {
	const [t = 0, w = 0, c = 0] = lineOf(rng, 3, 2);
	const tk = kindOn(rng, 'black', ANY, t);
	const wk = kindOn(rng, 'black', ANY, w);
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
export function screensAround(rng: Rng): Motif | null {
	const motif = twoScreens(rng, false);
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
	const k = kindOn(rng, side, ANY, sq);
	if (!k) return null;
	motif.pieces.push(piece(side, k, [sq]));
	return motif;
}

/**
 * A Horse three jumps from a slow target short of the river, clear of the black palace. On the way, the jump that
 * looks nearest lands where a black piece holds the leg of the last jump.
 */
export function horseTrap(rng: Rng): Motif | null {
	const t = rng.pick(rect(0, 8, 3, 4));
	const trap = rng.pick(horseFrom(t));
	const leg = legOf(trap, t) as Square;
	const mid = rng.pick(horseFrom(trap).filter((s) => s !== t));
	const starts = horseFrom(mid).filter((s) => s !== trap && !horseFrom(t).includes(s));
	const tk = kindOn(rng, 'black', ['soldier', 'elephant'], t);
	const lk = kindOn(rng, 'black', ANY, leg);
	if (!starts.length || !tk || !lk) return null;
	return {
		pieces: [piece('black', tk, [t]), piece('red', 'horse', starts), piece('black', lk, [leg])],
		t,
	};
}
