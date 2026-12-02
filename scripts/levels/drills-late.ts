import type { Topic } from '../../src/game/config/index.ts';
import type { Kind } from '../../src/game/logic/xiangqi/index.ts';
import { BLACK_HALF } from './board.ts';
import { around, beside, type Drill, invader, pinned, pinnedByGeneral } from './drills.ts';

/** Across the river: a black piece a soldier can take from beside it. */
const acrossRiver = { kinds: ['soldier', 'horse', 'cannon'] as Kind[], area: BLACK_HALF };

/** The Soldier, Elephant, Advisor, General and Check chapters' puzzles in order; each chapter's boss follows them. */
export const LATE_DRILLS: Partial<Record<Topic, readonly Drill[]>> = {
	soldier: [
		{
			goal: 'capture',
			moves: [1, 1],
			mover: 'soldier',
			walls: [0, 1],
			from: around(1),
			teach: 'soldier',
		},
		{
			goal: 'capture',
			moves: [1, 1],
			mover: 'soldier',
			walls: [1, 1],
			target: acrossRiver,
			from: beside,
		},
		{
			goal: 'capture',
			moves: [2, 2],
			mover: 'soldier',
			walls: [1, 2],
			stuck: true,
			from: around(2),
		},
		{ goal: 'reach', moves: [2, 2], mover: 'soldier', walls: [1, 1], from: around(2) },
		{
			goal: 'capture',
			moves: [2, 2],
			mover: 'soldier',
			walls: [1, 2],
			guards: 1,
			stuck: true,
			from: around(2),
		},
		{ goal: 'reach', moves: [3, 3], mover: 'soldier', walls: [2, 1], from: around(3) },
		{
			goal: 'capture',
			moves: [3, 3],
			mover: 'soldier',
			walls: [1, 2],
			stuck: true,
			from: around(3),
		},
	],
	elephant: [
		{ ...home('elephant', [1, 1], 2), walls: [1, 1], teach: 'elephant' },
		{ ...home('elephant', [1, 1], 2), walls: [1, 2] },
		{ ...home('elephant', [2, 2], 4), walls: [1, 1] },
		{ ...home('elephant', [2, 2], 4), walls: [2, 1] },
		{ ...home('elephant', [1, 1], 2), walls: [2, 1], guards: 1 },
		{ ...home('elephant', [2, 2], 4), walls: [2, 2], guards: 1 },
		{ ...home('elephant', [3, 3], 4), walls: [2, 1] },
	],
	advisor: [
		{ ...home('advisor', [1, 1], 1), walls: [1, 0], teach: 'advisor' },
		{ ...home('advisor', [1, 1], 2), walls: [1, 1] },
		{ ...home('advisor', [2, 2], 2), walls: [1, 1] },
		{ ...home('advisor', [2, 2], 2), walls: [1, 2], stuck: true },
		{ ...home('advisor', [1, 1], 2), walls: [2, 1], guards: 1 },
		{ ...home('advisor', [2, 2], 2), walls: [1, 2], guards: 1, stuck: true },
		{ ...home('advisor', [2, 2], 2), walls: [2, 1], guards: 1 },
	],
	general: [
		{ ...home('general', [1, 1], 1), walls: [1, 0], teach: 'general' },
		{ ...home('general', [1, 1], 1), walls: [1, 1] },
		// The flying-general rule: the generals pin the target between them.
		{ goal: 'capture', moves: [2, 2], mover: 'chariot', target: pinned, accept: pinnedByGeneral },
		{ ...home('general', [2, 2], 2), walls: [2, 1] },
		{ goal: 'capture', moves: [2, 2], mover: 'horse', target: pinned, accept: pinnedByGeneral },
		{ ...home('general', [2, 2], 2), walls: [2, 1], guards: 1 },
		{
			goal: 'capture',
			moves: [2, 3],
			mover: 'cannon',
			walls: [1, 1],
			target: pinned,
			accept: pinnedByGeneral,
		},
	],
	check: [
		{ goal: 'check', moves: [1, 1], extra: ['chariot', 'cannon'], walls: [1, 2], guards: 1 },
		{ goal: 'check', moves: [1, 1], mover: 'chariot', walls: [1, 2], guards: 1 },
		{ goal: 'check', moves: [1, 1], mover: 'cannon', walls: [1, 2], guards: 1 },
		{ goal: 'check', moves: [1, 1], mover: 'horse', extra: ['soldier'], walls: [1, 2], guards: 1 },
		{ goal: 'check', moves: [1, 1], mover: 'soldier', walls: [1, 2], guards: 1 },
		{ goal: 'check', moves: [2, 2], mover: 'chariot', walls: [2, 2], guards: 1 },
		{ goal: 'check', moves: [2, 2], mover: 'horse', walls: [1, 2], guards: 1 },
		{
			goal: 'check',
			moves: [2, 2],
			extra: ['horse', 'cannon', 'soldier'],
			walls: [1, 2],
			guards: 1,
		},
		{
			goal: 'check',
			moves: [2, 2],
			extra: ['chariot', 'horse', 'cannon'],
			walls: [2, 2],
			guards: 2,
		},
	],
};

/** A home piece takes an invader in `moves`, starting within `reach` of it. */
function home(
	mover: 'elephant' | 'advisor' | 'general',
	moves: Drill['moves'],
	reach: number,
): Drill {
	return { goal: 'capture', moves, mover, target: invader(mover), from: around(reach) };
}
