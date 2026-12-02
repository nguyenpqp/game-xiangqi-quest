import type { Lesson, Level } from '../../src/game/config/index.ts';
import {
	applyMove,
	attackedBy,
	fileOf,
	type Kind,
	legalMoves,
	type Move,
	moveKey,
	rankOf,
	type Square,
} from '../../src/game/logic/xiangqi/index.ts';
import { failedTurns, naturalMoves, scanRule, undoRule } from './booster.ts';
import {
	attacksOf,
	between,
	legOf,
	piecesBetween,
	redPlies,
	squaresOf,
	VALUE,
} from './geometry.ts';
import { capturesWith, lastPly, only, type Proof, startOf, targetOf, uses } from './proof-kit.ts';

/** The first red move does not capture, and the piece then attacks two black pieces it did not attack before. */
const forks =
	(kind: Kind): Proof =>
	(level) => {
		const first = redPlies(level)[0];
		if (level.goal.type !== 'captureAll' || !first || first.captured || first.piece.kind !== kind)
			return false;
		const before = new Set(attacksOf(first.before.board, first.move.from));
		const hit = attacksOf(first.after.board, first.move.to).filter((sq) => {
			const p = first.after.board[sq];
			return p?.side === 'black' && p.kind !== 'general' && !before.has(sq);
		});
		return hit.length >= 2;
	};

/**
 * A natural first move by `kind` (a capture, or a step lined up with the goal) lands on a point black attacks,
 * and the game's bot then stops red winning; `by` narrows the attackers.
 */
const avoids =
	(kind: Kind, by?: Kind): Proof =>
	(level) => {
		const start = startOf(level);
		const traps = naturalMoves(level).filter((m) => {
			if (start.board[m.from]?.kind !== kind || moveKey(m) === level.solution[0]) return false;
			const after = applyMove(start, m).position;
			return squaresOf(after.board, 'black', by).some((sq) =>
				attacksOf(after.board, sq).includes(m.to),
			);
		});
		return failedTurns(level, traps).length > 0;
	};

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

/** The Chariot, Cannon and Horse chapters' lessons. */
export const EARLY_PROOFS: Partial<Record<Lesson, Proof>> = {
	'chariot.rank': (l) => {
		const m = lastPly(l)?.move;
		return capturesWith(l, 'chariot') && !!m && rankOf(m.from) === rankOf(m.to);
	},
	'chariot.file': (l) => {
		const m = lastPly(l)?.move;
		return capturesWith(l, 'chariot') && !!m && fileOf(m.from) === fileOf(m.to);
	},
	// A Chariot on the target's line sees only red pieces in between; another way takes it.
	'chariot.ownBlock': (l) => {
		const board = startOf(l).board;
		const blocked = squaresOf(board, 'red', 'chariot').filter((c) => {
			const inWay = piecesBetween(board, c, targetOf(l));
			return !!inWay?.length && inWay.every((p) => p.side === 'red');
		});
		return blocked.length > 0 && !blocked.includes(redPlies(l)[0]?.move.from ?? -1);
	},
	// Two black pieces can be taken at once; the goal is the dearer one.
	'chariot.value': (l) => {
		const board = startOf(l).board;
		const prey = new Set(blackTargets(l, legalMoves(startOf(l))).map((m) => m.to));
		const t = targetOf(l);
		const worth = (sq: Square) => VALUE[board[sq]?.kind ?? 'soldier'];
		return (
			prey.size >= 2 && prey.has(t) && [...prey].every((sq) => sq === t || worth(sq) < worth(t))
		);
	},
	'chariot.turn': (l) => {
		const from = redPlies(l)[0]?.move.from ?? -1;
		const g = targetOf(l);
		return l.goal.type === 'reach' && fileOf(from) !== fileOf(g) && rankOf(from) !== rankOf(g);
	},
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
	'chariot.avoid': avoids('chariot'),
	'chariot.bait': (l) => l.bait !== undefined && undoRule(l)?.bait === l.bait,
	'chariot.fork': forks('chariot'),
	'cannon.slide': (l) =>
		l.goal.type === 'reach' && redPlies(l).every((p) => p.piece.kind === 'cannon' && !p.captured),
	'cannon.screen': (l) => screenSide(l) !== null,
	'cannon.ownScreen': (l) => screenSide(l) === 'red',
	'cannon.blackScreen': (l) => screenSide(l) === 'black',
	// The Cannon behind two black screens cannot take; the capture comes over one screen another way.
	'cannon.twoScreens': (l) => {
		const board = startOf(l).board;
		const stuck = cannonsBehind(l, 2).some((c) =>
			piecesBetween(board, c, targetOf(l))?.every((p) => p.side === 'black'),
		);
		return stuck && screenSide(l) !== null;
	},
	// A red screen of two moves off the line, then the same Cannon takes.
	'cannon.moveScreen': (l) => {
		const [first] = redPlies(l);
		const last = lastPly(l);
		if (!first || !last) return false;
		return cannonsBehind(l, 2).some(
			(c) =>
				legOn(c, targetOf(l), first.move.from) &&
				!legOn(c, targetOf(l), first.move.to) &&
				last.move.from === c &&
				last.captured !== null,
		);
	},
	// Nothing stands between Cannon and target; a red piece steps in, then the Cannon takes.
	'cannon.makeScreen': (l) => {
		const [first] = redPlies(l);
		const last = lastPly(l);
		if (!first || !last) return false;
		return cannonsBehind(l, 0).some(
			(c) => legOn(c, targetOf(l), first.move.to) && last.move.from === c && last.captured !== null,
		);
	},
	// A piece stands between a Cannon and the goal point: a Cannon moves around, it jumps only to capture.
	'cannon.jumpOnly': (l) => {
		const board = startOf(l).board;
		const blocked = squaresOf(board, 'red', 'cannon').some(
			(c) => (piecesBetween(board, c, targetOf(l))?.length ?? 0) > 0,
		);
		return l.goal.type === 'reach' && blocked && l.minMoves >= 2 && only(l, 'cannon');
	},
	'cannon.withChariot': uses('cannon', 'chariot'),
	'cannon.avoid': avoids('cannon', 'cannon'),
	'cannon.fork': forks('cannon'),
	'horse.jump': (l) => l.minMoves === 1 && capturesWith(l, 'horse'),
	// A red Horse is one jump from the target, but a piece sits on its leg.
	'horse.hobbled': (l) => {
		const board = startOf(l).board;
		const hobbled = squaresOf(board, 'red', 'horse').some((h) => {
			const leg = legOf(h, targetOf(l));
			return leg !== null && board[leg] !== null;
		});
		return hobbled && l.minMoves >= 2 && only(l, 'horse');
	},
	// The capture's leg is free while another jump of the same Horse is blocked.
	'horse.legFree': (l) => {
		const last = lastPly(l);
		if (!last || !capturesWith(l, 'horse')) return false;
		const board = last.before.board;
		const blocked = ALL_SQUARES.some((to) => {
			const leg = legOf(last.move.from, to);
			return leg !== null && board[leg] !== null;
		});
		return l.minMoves === 1 && blocked;
	},
	'horse.route': (l) => l.goal.type === 'reach' && l.minMoves >= 2 && only(l, 'horse'),
	'horse.fork': forks('horse'),
	// A first Horse move closer to the goal lands one jump from it with that jump's leg blocked.
	'horse.avoidHobble': (l) => {
		const start = startOf(l);
		const g = targetOf(l);
		const dist = (a: Square) => Math.abs(fileOf(a) - fileOf(g)) + Math.abs(rankOf(a) - rankOf(g));
		const trap = legalMoves(start).some((m) => {
			if (start.board[m.from]?.kind !== 'horse' || moveKey(m) === l.solution[0]) return false;
			const leg = legOf(m.to, g);
			const board = applyMove(start, m).position.board;
			return leg !== null && board[leg] !== null && dist(m.to) < dist(m.from);
		});
		return trap && l.minMoves >= 2 && only(l, 'horse');
	},
	// A red piece on the Horse's leg steps away, then that Horse takes.
	'horse.unblock': (l) => {
		const [first] = redPlies(l);
		const last = lastPly(l);
		if (!first || !last || l.minMoves !== 2) return false;
		const leg = legOf(last.move.from, targetOf(l));
		return leg === first.move.from && last.piece.kind === 'horse' && last.captured !== null;
	},
	'horse.withChariot': uses('horse', 'chariot'),
	'horse.hidden': (l) => scanRule(l) !== null,
	// The target could move at the start; after the first Horse move every point it can go to is attacked.
	'horse.lock': (l) => {
		const [first] = redPlies(l);
		const t = targetOf(l);
		if (!first || first.piece.kind !== 'horse' || first.captured || l.minMoves < 2) return false;
		const free = legalMoves({ ...startOf(l), turn: 'black' }, t);
		const flights = legalMoves(first.after, t);
		const red = attackedBy(first.after, 'red');
		return free.length > 0 && flights.every((m) => red.has(m.to)) && only(l, 'horse');
	},
	'horse.journey': (l) => l.minMoves >= 3 && only(l, 'horse'),
};
