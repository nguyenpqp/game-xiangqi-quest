import type { Level, Theme } from '../../src/game/config/index.ts';
import {
	applyMove,
	attackedBy,
	fileOf,
	type Kind,
	legalMoves,
	type Move,
	moveKey,
	parseMoveKey,
	rankOf,
	refusalOf,
	type Square,
} from '../../src/game/logic/xiangqi/index.ts';
import { scanRule, undoRule } from './booster.ts';
import { attacksOf, between, legOf, piecesBetween, redPlies, squaresOf } from './geometry.ts';
import {
	capturesWith,
	lastPly,
	needs,
	only,
	type Proof,
	startOf,
	targetOf,
	uses,
} from './proof-kit.ts';

/** A red move of `kind` captures nothing, and the piece then attacks two black pieces it did not attack before. */
const forks =
	(kind: Kind): Proof =>
	(level) =>
		level.goal.type === 'captureAll' &&
		redPlies(level).some((ply) => {
			if (ply.captured || ply.piece.kind !== kind) return false;
			const before = new Set(attacksOf(ply.before.board, ply.move.from));
			const hit = attacksOf(ply.after.board, ply.move.to).filter((sq) => {
				const p = ply.after.board[sq];
				return p?.side === 'black' && p.kind !== 'general' && !before.has(sq);
			});
			return hit.length >= 2;
		});

/** The last red move: a capture by a Cannon, with its one screen of `side`. */
const screenSide = (level: Level): 'red' | 'black' | null => {
	const last = lastPly(level);
	if (last?.piece.kind !== 'cannon' || !last.captured) return null;
	return piecesBetween(last.before.board, last.move.from, last.move.to)?.[0]?.side ?? null;
};

/** Red Cannons on the target's line with `n` pieces between them and it. */
const cannonsBehind = (level: Level, n: number): Square[] => {
	const board = startOf(level).board;
	return squaresOf(board, 'red', 'cannon').filter(
		(c) => piecesBetween(board, c, targetOf(level))?.length === n,
	);
};

const blackTargets = (level: Level, moves: readonly Move[]) => {
	const board = startOf(level).board;
	return moves.filter((m) => {
		const p = board[m.to];
		return p?.side === 'black' && p.kind !== 'general';
	});
};

const ALL_SQUARES = Array.from({ length: 90 }, (_, i) => i);

/** `sq` lies strictly between `a` and `b` on their line. */
const legOn = (a: Square, b: Square, sq: Square): boolean => !!between(a, b)?.includes(sq);

/** The Chariot, Cannon and Horse chapters' themes. */
export const EARLY_PROOFS: Partial<Record<Theme, Proof>> = {
	// A guarded black piece can be taken at the start; the target is unguarded when taken.
	'chariot.unguarded': (l) => {
		const start = startOf(l);
		const guarded = attackedBy(start, 'black');
		const bait = blackTargets(l, legalMoves(start)).some(
			(m) => m.to !== targetOf(l) && guarded.has(m.to),
		);
		const last = lastPly(l);
		return bait && !!last && !attackedBy(last.before, 'black').has(last.move.to);
	},
	'chariot.bait': (l) => l.bait !== undefined && undoRule(l)?.bait === l.bait,
	'chariot.twoPrey': forks('chariot'),
	// The Chariot takes a prey that shields another: just before, its move onto the far one is refused as blocked.
	'chariot.review': (l) =>
		redPlies(l).some(
			({ captured, piece, move, before }) =>
				!!captured &&
				piece.kind === 'chariot' &&
				before.board.some(
					(p, far) =>
						p?.side === 'black' &&
						p.kind !== 'general' &&
						legOn(move.from, far, move.to) &&
						refusalOf(before, { from: move.from, to: far }) === 'blocked',
				),
		),
	// The marked Soldier runs: black's stored reply to the key moves it.
	'soldier.flee': (l) =>
		'square' in l.goal &&
		l.solution[1] !== undefined &&
		parseMoveKey(l.solution[1]).from === l.goal.square,
	'cannon.ownScreen': (l) => screenSide(l) === 'red',
	// The Cannon behind two black screens cannot take; the capture comes over one screen another way.
	'cannon.twoScreens': (l) => {
		const board = startOf(l).board;
		const stuck = cannonsBehind(l, 2).some((c) =>
			piecesBetween(board, c, targetOf(l))?.every((p) => p.side === 'black'),
		);
		return stuck && screenSide(l) !== null;
	},
	// A Cannon takes over one screen, after a red piece stepped off that line while it held two.
	'cannon.moveScreen': (l) => {
		const plies = redPlies(l);
		const last = plies.at(-1);
		if (last?.piece.kind !== 'cannon' || !last.captured) return false;
		const [c, t] = [last.move.from, last.move.to];
		const stepped = plies.some(
			(p) =>
				legOn(c, t, p.move.from) &&
				!legOn(c, t, p.move.to) &&
				piecesBetween(p.before.board, c, t)?.length === 2,
		);
		return stepped && needs('cannon')(l);
	},
	// A Cannon takes over a red screen that stepped onto an empty point during the solution.
	'cannon.makeScreen': (l) => {
		const last = lastPly(l);
		if (screenSide(l) !== 'red' || !last) return false;
		const screen = between(last.move.from, last.move.to)?.find((sq) => last.before.board[sq]);
		return screen !== undefined && startOf(l).board[screen] === null && needs('cannon')(l);
	},
	// The Cannon takes over the piece that blocks a red Chariot's line to the target.
	'cannon.overWall': (l) => {
		const last = lastPly(l);
		if (screenSide(l) !== 'red' || !last) return false;
		const t = targetOf(l);
		const wall = between(last.move.from, t)?.find((sq) => last.before.board[sq]);
		const board = startOf(l).board;
		const blocks = squaresOf(board, 'red', 'chariot').some(
			(r) =>
				wall !== undefined &&
				!!between(r, t)?.includes(wall) &&
				piecesBetween(board, r, t)?.length === 1,
		);
		return blocks && needs('cannon')(l);
	},
	'cannon.withChariot': uses('cannon', 'chariot'),
	'cannon.fork': forks('cannon'),
	// The capture's leg is free while another jump of the same Horse is blocked.
	'horse.legFree': (l) => {
		const last = lastPly(l);
		if (!last || !capturesWith(l, 'horse')) return false;
		const board = last.before.board;
		const blocked = ALL_SQUARES.some((to) => {
			const leg = legOf(last.move.from, to);
			return leg !== null && board[leg] !== null;
		});
		return blocked;
	},
	'horse.fork': forks('horse'),
	// On the way, another Horse move closer to the goal would land one jump from it with that jump's leg blocked.
	'horse.avoidHobble': (l) => {
		const g = targetOf(l);
		const dist = (a: Square) => Math.abs(fileOf(a) - fileOf(g)) + Math.abs(rankOf(a) - rankOf(g));
		const trap = redPlies(l).some(({ before, move }) =>
			legalMoves(before).some((m) => {
				if (before.board[m.from]?.kind !== 'horse' || moveKey(m) === moveKey(move)) return false;
				const leg = legOf(m.to, g);
				const board = applyMove(before, m).position.board;
				return leg !== null && board[leg] !== null && dist(m.to) < dist(m.from);
			}),
		);
		return trap && l.minMoves >= 2 && only(l, 'horse');
	},
	// A red piece holds the leg of a red Horse's jump onto the target; it steps away, and a Horse takes.
	'horse.unblock': (l) => {
		const board = startOf(l).board;
		const moved = new Set(redPlies(l).map((p) => p.move.from));
		const freed = squaresOf(board, 'red', 'horse').some((h) => {
			const leg = legOf(h, targetOf(l));
			return leg !== null && board[leg]?.side === 'red' && moved.has(leg);
		});
		return freed && capturesWith(l, 'horse');
	},
	'horse.hidden': (l) => scanRule(l) !== null,
	'horse.journey': (l) => l.minMoves >= 3 && only(l, 'horse'),
};
