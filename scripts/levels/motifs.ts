import {
	applyMove,
	attackedBy,
	fileOf,
	type Kind,
	legalMoves,
	rankOf,
	type Side,
	type Square,
	square,
} from '../../src/game/logic/xiangqi/index.ts';
import type { Cells } from '../../src/game/logic/xiangqi/targets.ts';
import { lineOf } from './beginner.ts';
import { ALL, homeOf } from './board.ts';
import { horseFrom, type Motif } from './drills.ts';
import { attacksOf, between, legOf } from './geometry.ts';
import { near, piece, type Start } from './recipe.ts';
import type { Rng } from './rng.ts';

const CHEAP: readonly Kind[] = ['soldier', 'advisor', 'elephant'];
const DEAR: readonly Kind[] = ['horse', 'cannon'];
export const ANY: readonly Kind[] = ['soldier', 'advisor', 'elephant', 'horse', 'cannon'];
export const INVADERS: readonly Kind[] = ['soldier', 'horse', 'cannon'];

/** A kind of `kinds` that may stand on `sq` for `side`, or null. */
export function kindOn(rng: Rng, side: Side, kinds: readonly Kind[], sq: Square): Kind | null {
	const fits = kinds.filter((k) => homeOf(side, k).includes(sq));
	return fits.length ? rng.pick(fits) : null;
}

/** A point on the file or rank of `sq`, at least two points from it. */
const alongLine = (rng: Rng, sq: Square, byFile: boolean): Square => {
	for (;;) {
		const s = byFile ? square(fileOf(sq), rng.int(10)) : square(rng.int(9), rankOf(sq));
		if (Math.abs(fileOf(s) - fileOf(sq)) + Math.abs(rankOf(s) - rankOf(sq)) >= 2) return s;
	}
};

/** A red mover with a cheap black piece on its line, to take at once, and the target off its lines, further. */
export function twoPrey(rng: Rng, mover: Kind, dear = DEAR, cheap = CHEAP): Motif | null {
	const c = rng.pick(ALL);
	const x = alongLine(rng, c, rng.int(2) === 0);
	const t = rng.pick(
		near(c, 4).filter((sq) => fileOf(sq) !== fileOf(c) && rankOf(sq) !== rankOf(c)),
	);
	const tk = kindOn(rng, 'black', dear, t);
	const xk = kindOn(rng, 'black', cheap, x);
	if (!tk || !xk) return null;
	return {
		pieces: [piece('black', tk, [t]), piece('black', xk, [x]), piece('red', mover, [c])],
		t,
	};
}

/** Two slow black pieces close together and the mover nearby: the goal takes both. */
export function forkPair(rng: Rng, mover: Kind): Motif {
	const t = rng.pick(ALL);
	return {
		pieces: [
			piece('black', rng.pick(CHEAP), near(t, 2)),
			piece('black', rng.pick(CHEAP), near(t, 2)),
			piece('red', mover, near(t, 3)),
		],
		t,
	};
}

/** Two black pieces on one line, a red screen inside each, and a Cannon that can step between the screens. */
export function cannonFork(rng: Rng): Motif | null {
	const [a = 0, sa = 0, f = 0, sb = 0, b = 0] = lineOf(rng, 5, 1);
	const byFile = fileOf(a) === fileOf(b);
	const c = alongLine(rng, f, !byFile);
	const ak = kindOn(rng, 'black', CHEAP, a);
	const bk = kindOn(rng, 'black', CHEAP, b);
	const screens = [sa, sb].map((sq) =>
		kindOn(rng, 'red', ['soldier', 'advisor', 'elephant', 'horse'], sq),
	);
	if (!ak || !bk || screens.some((k) => !k)) return null;
	return {
		pieces: [
			piece('black', ak, [a]),
			piece('black', bk, [b]),
			piece('red', screens[0] as Kind, [sa]),
			piece('red', screens[1] as Kind, [sb]),
			piece('red', 'cannon', [c]),
		],
		t: f,
	};
}

const prey = (cells: Cells, sq: Square) =>
	attacksOf(cells, sq).filter((s) => cells[s]?.side === 'black' && cells[s]?.kind !== 'general');

/** No red piece attacks a black piece yet, and one non-capturing move of `kind` would attack two at once. */
export const forkReady =
	(kind: Kind) =>
	({ position }: Start): boolean => {
		const red = attackedBy(position, 'red');
		if (position.board.some((p, sq) => p?.side === 'black' && p.kind !== 'general' && red.has(sq)))
			return false;
		return legalMoves(position).some(
			(m) =>
				position.board[m.from]?.kind === kind &&
				!position.board[m.to] &&
				prey(applyMove(position, m).position.board, m.to).length >= 2,
		);
	};

/** Target, two screens and a Cannon on one line; `redScreen` makes one screen a red piece of that kind. */
export function twoScreens(rng: Rng, redScreen?: Kind): Motif | null {
	const [t = 0, a = 0, b = 0, c = 0] = lineOf(rng, 4, 1);
	const red = redScreen ? rng.pick([a, b]) : -1;
	const tk = kindOn(rng, 'black', CHEAP, t);
	const kindsAt = (sq: Square) => (sq === red && redScreen ? [redScreen] : ANY);
	const ak = kindOn(rng, a === red ? 'red' : 'black', kindsAt(a), a);
	const bk = kindOn(rng, b === red ? 'red' : 'black', kindsAt(b), b);
	if (!tk || !ak || !bk) return null;
	return {
		pieces: [
			piece('black', tk, [t]),
			piece(a === red ? 'red' : 'black', ak, [a]),
			piece(b === red ? 'red' : 'black', bk, [b]),
			piece('red', 'cannon', [c]),
		],
		t,
	};
}

/** Target and Cannon on one open line, a red Chariot across it that steps into the gap. */
export function openLine(rng: Rng): Motif | null {
	const [t = 0, c = 0] = lineOf(rng, 2, 3);
	const tk = kindOn(rng, 'black', ANY, t);
	const gap = between(t, c) ?? [];
	if (!tk || gap.length === 0) return null;
	const mid = gap[Math.floor(gap.length / 2)] as Square;
	const byFile = fileOf(t) === fileOf(c);
	const across = ALL.filter(
		(sq) => sq !== mid && (byFile ? rankOf(sq) === rankOf(mid) : fileOf(sq) === fileOf(mid)),
	);
	return {
		pieces: [piece('black', tk, [t]), piece('red', 'cannon', [c]), piece('red', 'chariot', across)],
		t,
	};
}

/** The goal point, a red piece and a Cannon on one line: the Cannon must go around. */
export function blockedStar(rng: Rng): Motif | null {
	const side = 'red';
	const [g = 0, w = 0, c = 0] = lineOf(rng, 3, 2);
	const wk = kindOn(rng, side, ANY, w);
	if (!wk) return null;
	return { pieces: [piece(side, wk, [w]), piece('red', 'cannon', [c])], t: g, star: [g] };
}

/**
 * A Horse one jump from the target with its leg holding a piece of `legSide`; or, for 'other', a jump short of
 * that point, where the capture's leg is free and another leg is not.
 */
export function horseLeg(
	rng: Rng,
	legSide: Side | 'other',
	redLegs: readonly Kind[] = ['soldier', 'elephant', 'advisor', 'cannon'],
): Motif | null {
	const t = rng.pick(ALL);
	const h = rng.pick(horseFrom(t));
	const tk = kindOn(rng, 'black', ANY, t);
	const leg = legOf(h, t);
	if (!tk || leg === null) return null;
	const other = horseFrom(h)
		.map((to) => legOf(h, to))
		.filter((l): l is Square => l !== null && l !== leg);
	const block = legSide === 'other' ? rng.pick(other) : leg;
	const side = legSide === 'other' ? rng.pick(['red', 'black'] as const) : legSide;
	const bk = kindOn(rng, side, side === 'red' ? redLegs : ANY, block);
	if (!bk) return null;
	const from =
		legSide === 'other' ? horseFrom(h).filter((s) => s !== t && s !== block && s !== leg) : [h];
	return {
		pieces: [piece('black', tk, [t]), piece('red', 'horse', from), piece(side, bk, [block])],
		t,
	};
}

/** A Horse up to four points from the target, and a black Horse one jump from that Horse: the attack a beginner misses. */
export function hiddenHorse(rng: Rng): Motif | null {
	const t = rng.pick(ALL);
	const tk = kindOn(rng, 'black', ['soldier', 'elephant', 'advisor', 'horse'], t);
	const h = rng.pick(near(t, 4).filter((s) => s !== t));
	const spots = horseFrom(h).filter((s) => s !== t);
	if (!tk || !spots.length) return null;
	return {
		pieces: [piece('black', tk, [t]), piece('red', 'horse', [h]), piece('black', 'horse', spots)],
		t,
	};
}
