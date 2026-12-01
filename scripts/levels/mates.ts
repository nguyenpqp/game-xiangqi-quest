import type { Kind } from '../../src/game/logic/xiangqi/index.ts';
import { BLACK_HALF, rect } from './board.ts';
import { type Draft, generals, type Layout, piece } from './recipe.ts';
import type { Rng } from './rng.ts';

const ATTACKERS: readonly Kind[] = ['chariot', 'horse', 'cannon', 'soldier'];
const DEFENDERS: readonly Kind[] = ['advisor', 'elephant'];

/** Red attackers near the black palace, black defenders at home, black attackers in red's half. */
function attackLayout(rng: Rng): Layout {
	const pieces = generals();
	for (let k = rng.int(3); k > 0; k--) pieces.push(piece('black', rng.pick(DEFENDERS)));
	for (let k = 1 + rng.int(2); k > 0; k--)
		pieces.push(piece('black', rng.pick(ATTACKERS), rect(0, 8, 4, 9)));
	for (let k = 2 + rng.int(2); k > 0; k--)
		pieces.push(piece('red', rng.pick(ATTACKERS), rect(1, 7, 0, 3)));
	for (let k = rng.int(2); k > 0; k--) pieces.push(piece('red', rng.pick(DEFENDERS)));
	return { pieces };
}

/** A mate puzzle with a single key move: no other first move mates within the limit. */
export const mateRecipe = (lo: number, hi: number): Draft => ({
	kind: 'puzzle',
	goal: 'mate',
	layout: attackLayout,
	moves: [lo, hi],
	budget: 400_000,
});

interface BossSpec {
	goal: 'captureAll' | 'mate';
	red: Kind[];
	black: Kind[];
	moves: readonly [number, number];
}

const BOSSES: Record<number, BossSpec> = {
	10: { goal: 'captureAll', red: ['chariot'], black: ['soldier', 'soldier'], moves: [4, 6] },
	20: {
		goal: 'captureAll',
		red: ['cannon', 'chariot'],
		black: ['soldier', 'elephant'],
		moves: [4, 6],
	},
	30: {
		goal: 'captureAll',
		red: ['horse', 'chariot'],
		black: ['soldier', 'advisor'],
		moves: [4, 6],
	},
	40: { goal: 'mate', red: ['chariot'], black: ['advisor', 'elephant'], moves: [4, 7] },
	50: { goal: 'mate', red: ['chariot', 'horse'], black: ['advisor', 'advisor'], moves: [5, 7] },
	60: {
		goal: 'mate',
		red: ['chariot', 'cannon'],
		black: ['advisor', 'advisor', 'elephant'],
		moves: [5, 8],
	},
};

/** A boss: an endgame against the bot, which flees (10, 20, 30) or fights (40, 50, 60). */
export function bossRecipe(id: number): Draft {
	const spec = BOSSES[id];
	if (!spec) throw new Error(`no boss at level ${id}`);
	return {
		kind: 'boss',
		goal: spec.goal,
		layout: (rng) => ({
			pieces: [
				...generals(),
				...spec.red.map((k) => piece('red', k, rng.int(2) ? BLACK_HALF : undefined)),
				...spec.black.map((k) => piece('black', k)),
			],
		}),
		moves: spec.moves,
		uses: spec.red,
		budget: 600_000,
	};
}
