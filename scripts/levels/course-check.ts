import { drill } from './beginner.ts';
import type { Lessoned } from './recipe.ts';

/** The Check chapter: one piece kind at a time, then a safe check, a double check and check in two. */
export const CHECK: readonly Lessoned[] = [
	drill({
		lesson: 'check.chariot',
		goal: 'check',
		mover: 'chariot',
		walls: [1, 2],
		guards: 1,
	}),
	drill({
		lesson: 'check.horse',
		goal: 'check',
		mover: 'horse',
		walls: [1, 2],
		guards: 1,
	}),
	drill({
		lesson: 'check.cannon',
		goal: 'check',
		mover: 'cannon',
		walls: [1, 2],
		guards: 1,
	}),
	drill({
		lesson: 'check.soldier',
		goal: 'check',
		mover: 'soldier',
		walls: [1, 2],
		guards: 1,
	}),
	drill({
		lesson: 'check.safe',
		goal: 'check',
		extra: ['chariot', 'horse'],
		walls: [1, 2],
		guards: 2,
	}),
	drill({
		lesson: 'check.safe',
		goal: 'check',
		extra: ['chariot', 'cannon'],
		walls: [1, 2],
		guards: 2,
	}),
	drill({
		lesson: 'check.double',
		goal: 'check',
		extra: ['chariot', 'horse', 'cannon'],
		walls: [1, 2],
		guards: 1,
	}),
	drill({
		lesson: 'check.ahead',
		goal: 'check',
		mover: 'chariot',
		walls: [2, 2],
		guards: 1,
	}),
	drill({
		lesson: 'check.ahead',
		goal: 'check',
		extra: ['horse', 'cannon', 'soldier'],
		walls: [1, 2],
		guards: 2,
	}),
];
