import type { Topic } from '../../src/game/config/index.ts';
import { around, type Drill, horseFrom } from './drills.ts';

/**
 * The Chariot, Cannon and Horse chapters' puzzles in order, the Chariot's from level 4, after the lit corners. The
 * chapter's boss follows them; the first drill of a piece chapter teaches that piece.
 */
export const EARLY_DRILLS: Partial<Record<Topic, readonly Drill[]>> = {
	chariot: [
		{ goal: 'capture', moves: [1, 1], mover: 'chariot', walls: [2, 1] },
		{ goal: 'reach', moves: [2, 2], mover: 'chariot', walls: [2, 1] },
		{ goal: 'capture', moves: [2, 2], mover: 'chariot', walls: [1, 2], stuck: true },
		{ goal: 'reach', moves: [2, 2], mover: 'chariot', walls: [1, 1], guards: 1 },
		{ goal: 'reach', moves: [3, 3], mover: 'chariot', walls: [3, 2] },
		{ goal: 'capture', moves: [2, 2], mover: 'chariot', walls: [1, 2], guards: 1, stuck: true },
	],
	cannon: [
		{ goal: 'capture', moves: [1, 1], mover: 'cannon', screen: 'red', teach: 'cannon' },
		{ goal: 'capture', moves: [1, 1], mover: 'cannon', walls: [1, 1], screen: 'black' },
		{ goal: 'capture', moves: [2, 2], mover: 'cannon', walls: [1, 2], stuck: true },
		{ goal: 'capture', moves: [1, 1], mover: 'cannon', walls: [2, 2], guards: 1 },
		{ goal: 'capture', moves: [2, 2], mover: 'cannon', walls: [2, 2], stuck: true },
		{ goal: 'reach', moves: [2, 2], mover: 'cannon', walls: [2, 1], guards: 1 },
		{ goal: 'capture', moves: [2, 2], mover: 'cannon', walls: [2, 2], guards: 1, stuck: true },
		{ goal: 'capture', moves: [1, 1], mover: 'cannon', walls: [2, 2], guards: 2 },
		{ goal: 'capture', moves: [2, 3], mover: 'cannon', walls: [2, 2], guards: 1, stuck: true },
		{ goal: 'reach', moves: [3, 3], mover: 'cannon', walls: [2, 2], guards: 1 },
		{ goal: 'capture', moves: [2, 3], mover: 'cannon', walls: [2, 2], guards: 2, stuck: true },
	],
	horse: [
		{ goal: 'capture', moves: [1, 1], mover: 'horse', from: horseFrom, teach: 'horse' },
		{ goal: 'capture', moves: [1, 1], mover: 'horse', walls: [2, 1], from: around(2) },
		{ goal: 'capture', moves: [2, 2], mover: 'horse', walls: [1, 2], stuck: true, from: around(3) },
		{ goal: 'reach', moves: [2, 2], mover: 'horse', walls: [2, 1], from: around(3) },
		{
			goal: 'capture',
			moves: [2, 2],
			mover: 'horse',
			walls: [1, 2],
			guards: 1,
			stuck: true,
			from: around(3),
		},
		{ goal: 'reach', moves: [3, 3], mover: 'horse', walls: [2, 1], from: around(3) },
		{ goal: 'capture', moves: [3, 3], mover: 'horse', walls: [1, 2], stuck: true, from: around(4) },
		{
			goal: 'capture',
			moves: [2, 3],
			mover: 'horse',
			walls: [2, 2],
			guards: 1,
			stuck: true,
			from: around(3),
		},
		// Level 31, where Scan unlocks: a black Horse or Cannon lies in wait.
		{
			goal: 'capture',
			moves: [2, 2],
			mover: 'horse',
			walls: [2, 1],
			guards: 1,
			guardKinds: ['horse', 'cannon'],
			from: around(3),
		},
		{ goal: 'capture', moves: [3, 3], mover: 'horse', walls: [2, 1], guards: 1, from: around(4) },
		{ goal: 'reach', moves: [3, 4], mover: 'horse', walls: [2, 2], guards: 1, from: around(4) },
	],
};
