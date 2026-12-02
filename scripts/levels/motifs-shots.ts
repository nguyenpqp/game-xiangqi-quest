import { fileOf, rankOf, type Square, square } from '../../src/game/logic/xiangqi/index.ts';
import { lineOf } from './beginner.ts';
import { ALL, homeOf } from './board.ts';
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
 * A red Chariot whose line to the target holds one red piece, then one empty point, and a Cannon across that point:
 * the piece that blocks the Chariot is the Cannon's screen.
 */
export function overWall(rng: Rng): Motif | null {
	const [t = 0, s = 0, r = 0] = lineOf(rng, 3, 2);
	const gap = between(s, r) ?? [];
	const tk = kindOn(rng, 'black', ANY, t);
	const sk = kindOn(rng, 'red', ['soldier', 'advisor', 'elephant', 'horse'], s);
	if (gap.length !== 1 || !tk || !sk) return null;
	const g = gap[0] as Square;
	const across = ALL.filter((sq) =>
		fileOf(t) === fileOf(r) ? rankOf(sq) === rankOf(g) : fileOf(sq) === fileOf(g),
	).filter((sq) => sq !== g);
	return {
		pieces: [
			piece('black', tk, [t]),
			piece('red', sk, [s]),
			piece('red', 'chariot', [r]),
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
	const motif = twoScreens(rng);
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
