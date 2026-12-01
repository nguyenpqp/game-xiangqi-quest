import {
	FILES,
	fileOf,
	type Kind,
	rankOf,
	type Side,
	type Square,
} from '../../src/game/logic/xiangqi/index.ts';
import { homeOf } from './board.ts';
import { near, type Start } from './recipe.ts';

/** One beginner puzzle on the full board, levels 4–39. */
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
	/** The target cannot move; the black walls stand next to it. */
	stuck?: boolean;
	/** The target, a screen of this side and the mover stand on one line, in that order. */
	screen?: Side;
	/** The black target's kinds and squares, when not any piece anywhere. */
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

/** Red's general has a sideways step it may not take because it would face the black general. */
function facingBlocksGeneral({ position: { board } }: Start): boolean {
	const g = board.findIndex((p) => p?.side === 'red' && p.kind === 'general');
	const k = board.findIndex((p) => p?.side === 'black' && p.kind === 'general');
	const palace = homeOf('red', 'general');
	return [g - 1, g + 1].some((s) => {
		if (!palace.includes(s) || fileOf(s) !== fileOf(k) || board[s]?.side === 'red') return false;
		for (let sq = k + FILES; sq < s; sq += FILES) if (board[sq]) return false;
		return true;
	});
}

const INVADERS: Kind[] = ['soldier', 'horse', 'cannon'];
const R = (kind: Kind): readonly Square[] => homeOf('red', kind);
const around = (r: number) => (t: Square) => near(t, r);

export const DRILLS: Record<number, Drill> = {
	// Chariot: slide in straight lines, stop at the first piece.
	4: { goal: 'capture', moves: [1, 1], mover: 'chariot', walls: [2, 1] },
	5: { goal: 'reach', moves: [2, 2], mover: 'chariot', walls: [2, 1] },
	6: { goal: 'capture', moves: [2, 2], mover: 'chariot', walls: [1, 2], stuck: true },
	7: { goal: 'reach', moves: [2, 2], mover: 'chariot', walls: [1, 1], guards: 1 },
	8: { goal: 'reach', moves: [3, 3], mover: 'chariot', walls: [3, 2] },
	9: { goal: 'capture', moves: [2, 2], mover: 'chariot', walls: [1, 2], guards: 1, stuck: true },
	// Cannon: moves like a chariot, takes by jumping exactly one piece.
	11: { goal: 'capture', moves: [1, 1], mover: 'cannon', screen: 'red', teach: 'cannon' },
	12: { goal: 'capture', moves: [1, 1], mover: 'cannon', walls: [1, 1], screen: 'black' },
	13: { goal: 'capture', moves: [2, 2], mover: 'cannon', walls: [1, 2], stuck: true },
	14: { goal: 'capture', moves: [1, 1], mover: 'cannon', walls: [2, 2], guards: 1 },
	15: { goal: 'capture', moves: [2, 2], mover: 'cannon', walls: [2, 2], stuck: true },
	16: { goal: 'reach', moves: [2, 2], mover: 'cannon', walls: [2, 1], guards: 1 },
	17: { goal: 'capture', moves: [2, 2], mover: 'cannon', walls: [2, 2], guards: 1, stuck: true },
	18: { goal: 'capture', moves: [1, 1], mover: 'cannon', walls: [2, 2], guards: 2 },
	19: { goal: 'capture', moves: [2, 3], mover: 'cannon', walls: [2, 2], guards: 1, stuck: true },
	// Horse: one step straight then one diagonal, blocked by a piece on its leg.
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
	// Soldier, elephant, advisor and general, each in its own part of the board.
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
		moves: [1, 2],
		mover: 'general',
		walls: [1, 1],
		target: { kinds: INVADERS, area: R('general') },
		from: around(1),
		accept: facingBlocksGeneral,
	},
	// Check: attack the black general.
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
