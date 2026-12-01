import {
	fileOf,
	type Kind,
	legalMoves,
	rankOf,
	type Side,
	type Square,
} from '../../src/game/logic/xiangqi/index.ts';
import { homeOf, rect } from './board.ts';
import { near, type Start } from './recipe.ts';

export interface Drill {
	goal: 'capture' | 'reach' | 'check';
	moves: readonly [number, number];
	/** The piece the drill teaches: it makes every red move of the fastest wins. */
	mover?: Kind;
	/** Red pieces besides the general and the mover. */
	extra?: Kind[];
	/** Red and black pieces that only stand in the way: [red, black]. */
	walls?: [number, number];
	/** Black chariots, horses or cannons that guard squares. */
	guards?: number;
	stuck?: boolean;
	/** The target, a screen of this side and the mover stand on one line, in that order. */
	screen?: Side;
	target?: { kinds: Kind[]; area: readonly Square[] };
	/** Where the mover starts, given the target or star square. */
	from?: (t: Square) => readonly Square[];
	teach?: Kind;
	accept?: (s: Start) => boolean;
}

/** Squares from which a horse jumps onto `t`, its leg aside. */
const horseFrom = (t: Square): Square[] =>
	near(t, 2).filter((s) => {
		const df = Math.abs(fileOf(s) - fileOf(t));
		const dr = Math.abs(rankOf(s) - rankOf(t));
		return df + dr === 3 && df > 0 && dr > 0;
	});

/**
 * The flying-general rule pins the target: it stands alone between the two generals, so it cannot
 * leave their file, yet it could flee if the red general stepped aside.
 */
function pinnedByGeneral({ position, goal }: Start): boolean {
	if (goal.type !== 'capture') return false;
	const t = goal.square;
	const offFile = (board: Start['position']['board']) =>
		legalMoves({ board, turn: 'black' }, t).some((m) => fileOf(m.to) !== fileOf(t));
	if (offFile(position.board)) return false;
	const g = position.board.findIndex((p) => p?.side === 'red' && p.kind === 'general');
	const aside = [g - 1, g + 1].find(
		(s) => homeOf('red', 'general').includes(s) && !position.board[s],
	);
	if (aside === undefined) return false;
	const board = [...position.board];
	board[aside] = board[g] ?? null;
	board[g] = null;
	return offFile(board);
}

const INVADERS: Kind[] = ['soldier', 'horse', 'cannon'];
const R = (kind: Kind): readonly Square[] => homeOf('red', kind);
const around = (r: number) => (t: Square) => near(t, r);

export const DRILLS: Record<number, Drill> = {
	4: { goal: 'capture', moves: [1, 1], mover: 'chariot', walls: [2, 1] },
	5: { goal: 'reach', moves: [2, 2], mover: 'chariot', walls: [2, 1] },
	6: { goal: 'capture', moves: [2, 2], mover: 'chariot', walls: [1, 2], stuck: true },
	7: { goal: 'reach', moves: [2, 2], mover: 'chariot', walls: [1, 1], guards: 1 },
	8: { goal: 'reach', moves: [3, 3], mover: 'chariot', walls: [3, 2] },
	9: { goal: 'capture', moves: [2, 2], mover: 'chariot', walls: [1, 2], guards: 1, stuck: true },
	11: { goal: 'capture', moves: [1, 1], mover: 'cannon', screen: 'red', teach: 'cannon' },
	12: { goal: 'capture', moves: [1, 1], mover: 'cannon', walls: [1, 1], screen: 'black' },
	13: { goal: 'capture', moves: [2, 2], mover: 'cannon', walls: [1, 2], stuck: true },
	14: { goal: 'capture', moves: [1, 1], mover: 'cannon', walls: [2, 2], guards: 1 },
	15: { goal: 'capture', moves: [2, 2], mover: 'cannon', walls: [2, 2], stuck: true },
	16: { goal: 'reach', moves: [2, 2], mover: 'cannon', walls: [2, 1], guards: 1 },
	17: { goal: 'capture', moves: [2, 2], mover: 'cannon', walls: [2, 2], guards: 1, stuck: true },
	18: { goal: 'capture', moves: [1, 1], mover: 'cannon', walls: [2, 2], guards: 2 },
	19: { goal: 'capture', moves: [2, 3], mover: 'cannon', walls: [2, 2], guards: 1, stuck: true },
	21: { goal: 'capture', moves: [1, 1], mover: 'horse', from: horseFrom, teach: 'horse' },
	22: { goal: 'capture', moves: [1, 1], mover: 'horse', walls: [2, 1], from: around(2) },
	23: {
		goal: 'capture',
		moves: [2, 2],
		mover: 'horse',
		walls: [1, 2],
		stuck: true,
		from: around(3),
	},
	24: { goal: 'reach', moves: [2, 2], mover: 'horse', walls: [2, 1], from: around(3) },
	25: {
		goal: 'capture',
		moves: [2, 2],
		mover: 'horse',
		walls: [1, 2],
		guards: 1,
		stuck: true,
		from: around(3),
	},
	26: { goal: 'reach', moves: [3, 3], mover: 'horse', walls: [2, 1], from: around(3) },
	27: {
		goal: 'capture',
		moves: [3, 3],
		mover: 'horse',
		walls: [1, 2],
		stuck: true,
		from: around(4),
	},
	28: {
		goal: 'capture',
		moves: [2, 3],
		mover: 'horse',
		walls: [2, 2],
		guards: 1,
		stuck: true,
		from: around(3),
	},
	29: { goal: 'reach', moves: [3, 4], mover: 'horse', walls: [2, 2], guards: 1, from: around(4) },
	31: {
		goal: 'capture',
		moves: [1, 1],
		mover: 'soldier',
		walls: [0, 1],
		from: around(1),
		teach: 'soldier',
	},
	32: {
		goal: 'capture',
		moves: [2, 2],
		mover: 'soldier',
		walls: [1, 2],
		stuck: true,
		from: around(2),
	},
	33: {
		goal: 'capture',
		moves: [1, 1],
		mover: 'elephant',
		walls: [1, 1],
		target: { kinds: INVADERS, area: R('elephant') },
		from: around(2),
		teach: 'elephant',
	},
	34: {
		goal: 'capture',
		moves: [1, 1],
		mover: 'advisor',
		walls: [1, 0],
		target: { kinds: INVADERS, area: R('advisor') },
		from: around(1),
		teach: 'advisor',
	},
	35: {
		goal: 'capture',
		moves: [1, 1],
		mover: 'general',
		walls: [1, 0],
		target: { kinds: INVADERS, area: R('general') },
		from: around(1),
		teach: 'general',
	},
	36: {
		goal: 'capture',
		moves: [2, 2],
		mover: 'chariot',
		target: { kinds: ['horse', 'cannon'], area: rect(4, 4, 0, 9) },
		accept: pinnedByGeneral,
	},
	37: { goal: 'check', moves: [1, 1], extra: ['chariot', 'cannon'], walls: [1, 2], guards: 1 },
	38: {
		goal: 'check',
		moves: [1, 1],
		mover: 'horse',
		extra: ['soldier'],
		walls: [1, 2],
		guards: 1,
	},
	39: {
		goal: 'check',
		moves: [2, 2],
		extra: ['horse', 'cannon', 'soldier'],
		walls: [1, 2],
		guards: 1,
	},
};
