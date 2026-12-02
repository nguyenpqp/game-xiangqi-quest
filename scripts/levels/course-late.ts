import type { Kind } from '../../src/game/logic/xiangqi/index.ts';
import { drill } from './beginner.ts';
import { BLACK_HALF, rect } from './board.ts';
import { around, beside, type Drill, invader, pinned, pinnedByGeneral } from './drills.ts';
import {
	advisorEdge,
	advisorShield,
	elephantEye,
	elephantRiver,
	generalsFace,
	soldierBehind,
	soldierFront,
} from './motifs-home.ts';
import { type Draft, near } from './recipe.ts';

/** Across the river: a black piece a soldier can take from beside it. */
const acrossRiver = { kinds: ['soldier', 'horse', 'cannon'] as Kind[], area: BLACK_HALF };
const PALACE = rect(3, 5, 0, 2);

/** A home piece takes an invader in `moves`, starting within `reach` of it. */
function home(
	mover: 'elephant' | 'advisor' | 'general',
	lesson: Drill['lesson'],
	moves: Drill['moves'],
	reach: number,
): Drill {
	return { lesson, goal: 'capture', moves, mover, target: invader(mover), from: around(reach) };
}

/** A home piece and a Chariot share the work; the General is always on the board, so it is never an extra. */
const team = (kind: 'elephant' | 'advisor' | 'general', lesson: Drill['lesson']): Drill => ({
	lesson,
	goal: 'capture',
	moves: [2, 2],
	uses: [kind, 'chariot'],
	extra: kind === 'general' ? ['chariot'] : [kind, 'chariot'],
	target: invader(kind),
	extraNear: 3,
	walls: [1, 1],
});

export const SOLDIER: readonly Draft[] = [
	drill({
		lesson: 'soldier.forward',
		goal: 'capture',
		moves: [1, 1],
		mover: 'soldier',
		walls: [0, 1],
		motif: soldierFront,
		teach: 'soldier',
	}),
	drill({
		lesson: 'soldier.sideways',
		goal: 'capture',
		moves: [1, 1],
		mover: 'soldier',
		walls: [1, 1],
		target: acrossRiver,
		from: beside,
	}),
	drill({
		lesson: 'soldier.noBack',
		goal: 'capture',
		moves: [1, 2],
		mover: 'soldier',
		walls: [1, 1],
		motif: soldierBehind,
	}),
	drill({
		lesson: 'soldier.reach',
		goal: 'reach',
		moves: [2, 2],
		mover: 'soldier',
		walls: [1, 1],
		from: around(2),
	}),
	drill({
		lesson: 'soldier.pair',
		goal: 'capture',
		moves: [1, 2],
		mover: 'soldier',
		extra: ['soldier'],
		extraNear: 2,
		walls: [1, 1],
		guards: 1,
		target: acrossRiver,
		from: around(2),
	}),
	drill({
		lesson: 'soldier.press',
		goal: 'reach',
		moves: [2, 3],
		mover: 'soldier',
		walls: [1, 1],
		motif: (rng) => {
			const t = rng.pick(PALACE);
			return { pieces: [{ side: 'red', kind: 'soldier', area: near(t, 3) }], t, star: [t] };
		},
	}),
	drill({
		lesson: 'soldier.withChariot',
		goal: 'capture',
		moves: [2, 3],
		uses: ['soldier', 'chariot'],
		extra: ['soldier', 'chariot'],
		extraNear: 3,
		walls: [1, 2],
		target: acrossRiver,
	}),
];

export const ELEPHANT: readonly Draft[] = [
	drill({ ...home('elephant', 'elephant.move', [1, 1], 2), walls: [1, 1], teach: 'elephant' }),
	drill({
		lesson: 'elephant.eye',
		goal: 'reach',
		moves: [2, 3],
		mover: 'elephant',
		walls: [1, 1],
		motif: elephantEye,
	}),
	drill({ ...home('elephant', 'elephant.river', [1, 2], 2), walls: [1, 0], motif: elephantRiver }),
	drill({ ...home('elephant', 'elephant.guard', [1, 2], 2), walls: [2, 1] }),
	drill({ ...home('elephant', 'elephant.capture', [2, 2], 4), walls: [2, 1] }),
	drill(team('elephant', 'elephant.combine')),
	drill({ ...home('elephant', 'elephant.hard', [2, 3], 4), walls: [2, 2], guards: 1 }),
];

export const ADVISOR: readonly Draft[] = [
	drill({ ...home('advisor', 'advisor.move', [1, 1], 1), walls: [1, 0], teach: 'advisor' }),
	drill({ ...home('advisor', 'advisor.palace', [1, 2], 2), walls: [1, 0], motif: advisorEdge }),
	drill({
		lesson: 'advisor.shield',
		goal: 'capture',
		moves: [1, 2],
		uses: ['chariot'],
		walls: [1, 1],
		motif: advisorShield,
	}),
	drill({ ...home('advisor', 'advisor.capture', [2, 2], 2), walls: [1, 1] }),
	drill(team('advisor', 'advisor.combine')),
	drill({ ...home('advisor', 'advisor.hard', [2, 2], 2), walls: [1, 2], guards: 1 }),
	drill({ ...home('advisor', 'advisor.hard', [2, 3], 2), walls: [2, 2], guards: 1 }),
];

export const GENERAL: readonly Draft[] = [
	drill({ ...home('general', 'general.step', [1, 1], 1), walls: [1, 0], teach: 'general' }),
	drill({
		lesson: 'general.face',
		goal: 'capture',
		moves: [1, 2],
		mover: 'general',
		walls: [1, 0],
		motif: generalsFace,
	}),
	drill({
		lesson: 'general.pin',
		goal: 'capture',
		moves: [2, 2],
		mover: 'chariot',
		target: pinned,
		accept: pinnedByGeneral,
	}),
	drill({
		lesson: 'general.pin',
		goal: 'capture',
		moves: [2, 3],
		mover: 'cannon',
		walls: [1, 1],
		target: pinned,
		accept: pinnedByGeneral,
	}),
	drill({ ...home('general', 'general.capture', [2, 2], 2), walls: [2, 1] }),
	drill(team('general', 'general.combine')),
	drill({ ...team('general', 'general.combine'), walls: [2, 2], guards: 1 }),
];
