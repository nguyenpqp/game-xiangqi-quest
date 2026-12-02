import type { Lesson } from '../../src/game/config/index.ts';
import { fileOf, inCheck, rankOf, square } from '../../src/game/logic/xiangqi/index.ts';
import { pinnedByGeneral } from './drills.ts';
import { attacksOf, generalOf, piecesBetween, redKinds, redPlies, squaresOf } from './geometry.ts';
import {
	capturesWith,
	lastPly,
	only,
	type Proof,
	startOf,
	targetOf,
	teamsUp,
	uses,
} from './proof-kit.ts';

/** The Soldier, Elephant, Advisor and General chapters' lessons, and the two that need no proof. */
export const HOME_PROOFS: Partial<Record<Lesson, Proof>> = {
	basics: () => true,
	boss: () => true,
	'soldier.forward': (l) => {
		const m = lastPly(l)?.move;
		return (
			l.minMoves === 1 &&
			capturesWith(l, 'soldier') &&
			!!m &&
			rankOf(m.from) >= 5 &&
			rankOf(m.to) < rankOf(m.from)
		);
	},
	'soldier.sideways': (l) => {
		const m = lastPly(l)?.move;
		return capturesWith(l, 'soldier') && !!m && rankOf(m.from) === rankOf(m.to);
	},
	// A black piece stands right behind a red Soldier, out of its reach.
	'soldier.noBack': (l) => {
		const board = startOf(l).board;
		const behind = squaresOf(board, 'red', 'soldier').some((s) => {
			const p = rankOf(s) < 9 ? board[s + 9] : null;
			return p?.side === 'black' && p.kind !== 'general' && s + 9 !== targetOf(l);
		});
		return behind && only(l, 'soldier');
	},
	'soldier.reach': (l) => l.goal.type === 'reach' && only(l, 'soldier'),
	// Two red Soldiers: the one that takes stands guarded by the other.
	'soldier.pair': (l) => {
		const last = lastPly(l);
		if (!last || !capturesWith(l, 'soldier')) return false;
		const guards = squaresOf(last.after.board, 'red', 'soldier').filter((s) => s !== last.move.to);
		return guards.some((s) => attacksOf(last.after.board, s).includes(last.move.to));
	},
	'soldier.press': (l) => {
		const g = targetOf(l);
		const inPalace = fileOf(g) >= 3 && fileOf(g) <= 5 && rankOf(g) <= 2;
		return l.goal.type === 'reach' && inPalace && only(l, 'soldier');
	},
	'soldier.withChariot': uses('soldier', 'chariot'),
	'elephant.move': (l) => l.minMoves === 1 && capturesWith(l, 'elephant'),
	// A red Elephant is two points diagonally from the target, its eye blocked.
	'elephant.eye': (l) => {
		const board = startOf(l).board;
		const t = targetOf(l);
		const blocked = squaresOf(board, 'red', 'elephant').some((e) => {
			const df = fileOf(t) - fileOf(e);
			const dr = rankOf(t) - rankOf(e);
			return (
				Math.abs(df) === 2 &&
				Math.abs(dr) === 2 &&
				board[square(fileOf(e) + df / 2, rankOf(e) + dr / 2)] !== null
			);
		});
		return blocked && only(l, 'elephant');
	},
	// A red Elephant on the river bank faces a black piece across it, eye free: the river still stops it.
	'elephant.river': (l) => {
		const board = startOf(l).board;
		const across = squaresOf(board, 'red', 'elephant').some((e) => {
			if (rankOf(e) !== 5) return false;
			return [-2, 2].some((df) => {
				const f = fileOf(e) + df;
				if (f < 0 || f > 8) return false;
				const p = board[square(f, 3)];
				return (
					p?.side === 'black' &&
					p.kind !== 'general' &&
					board[square(fileOf(e) + df / 2, 4)] === null
				);
			});
		});
		return across && only(l, 'elephant');
	},
	// The target is an invader on red's side that attacks a red piece.
	'elephant.guard': (l) => {
		const board = startOf(l).board;
		const t = targetOf(l);
		const threat = attacksOf(board, t).some((sq) => board[sq]?.side === 'red');
		return rankOf(t) >= 5 && threat && only(l, 'elephant');
	},
	'elephant.capture': (l) => l.minMoves >= 2 && only(l, 'elephant'),
	'elephant.combine': teamsUp('elephant'),
	'elephant.hard': (l) => l.minMoves >= 2 && only(l, 'elephant'),
	'advisor.move': (l) => l.minMoves === 1 && capturesWith(l, 'advisor'),
	// A black piece sits one point diagonally from a red Advisor, outside the palace.
	'advisor.palace': (l) => {
		const board = startOf(l).board;
		const outside = squaresOf(board, 'red', 'advisor').some((a) =>
			[-1, 1].some((df) =>
				[-1, 1].some((dr) => {
					const f = fileOf(a) + df;
					const r = rankOf(a) + dr;
					if (f < 0 || f > 8 || r < 0 || r > 9 || (f >= 3 && f <= 5 && r >= 7)) return false;
					const p = board[square(f, r)];
					return p?.side === 'black' && p.kind !== 'general';
				}),
			),
		);
		return outside && only(l, 'advisor');
	},
	// Without a red Advisor the red General would be in check; the solution leaves it in place.
	'advisor.shield': (l) => {
		const start = startOf(l);
		const moved = new Set(redPlies(l).map((p) => p.move.from));
		return squaresOf(start.board, 'red', 'advisor').some((a) => {
			const board = [...start.board];
			board[a] = null;
			return inCheck({ ...start, board }, 'red') && !moved.has(a);
		});
	},
	'advisor.capture': (l) => l.minMoves >= 2 && only(l, 'advisor'),
	'advisor.combine': teamsUp('advisor'),
	'advisor.hard': (l) => l.minMoves >= 2 && only(l, 'advisor'),
	'general.step': (l) => l.minMoves === 1 && capturesWith(l, 'general'),
	// A black piece next to the red General would open the file to the black General if taken.
	'general.face': (l) => {
		const start = startOf(l);
		const g = generalOf(start.board, 'red');
		const bg = generalOf(start.board, 'black');
		const tempting = [g - 1, g + 1].some((s) => {
			const p = start.board[s];
			if (!p || p.side !== 'black' || s === targetOf(l) || fileOf(s) !== fileOf(bg)) return false;
			return rankOf(s) === rankOf(g) && piecesBetween(start.board, s, bg)?.length === 0;
		});
		return tempting && redKinds(l).has('general');
	},
	'general.pin': (l) =>
		pinnedByGeneral({ position: startOf(l), goal: l.goal, at: [] }) && !redKinds(l).has('general'),
	'general.capture': (l) => l.minMoves >= 2 && only(l, 'general'),
	'general.combine': teamsUp('general'),
};
