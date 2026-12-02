import { drill } from './beginner.ts';
import type { Draft } from './recipe.ts';

/** The Check chapter: one piece kind at a time, then a safe check, a double check and check in two. */
export const CHECK: readonly Draft[] = [
	drill({
		lesson: 'check.chariot',
		goal: 'check',
		moves: [1, 1],
		mover: 'chariot',
		walls: [1, 2],
		guards: 1,
	}),
	drill({
		lesson: 'check.horse',
		goal: 'check',
		moves: [1, 1],
		mover: 'horse',
		walls: [1, 2],
		guards: 1,
	}),
	drill({
		lesson: 'check.cannon',
		goal: 'check',
		moves: [1, 1],
		mover: 'cannon',
		walls: [1, 2],
		guards: 1,
	}),
	drill({
		lesson: 'check.soldier',
		goal: 'check',
		moves: [1, 1],
		mover: 'soldier',
		walls: [1, 2],
		guards: 1,
	}),
	drill({
		lesson: 'check.safe',
		goal: 'check',
		moves: [1, 1],
		extra: ['chariot', 'horse'],
		walls: [1, 2],
		guards: 2,
	}),
	drill({
		lesson: 'check.safe',
		goal: 'check',
		moves: [1, 1],
		extra: ['chariot', 'cannon', 'horse'],
		walls: [2, 2],
		guards: 2,
	}),
	drill({
		lesson: 'check.double',
		goal: 'check',
		moves: [1, 1],
		extra: ['chariot', 'horse', 'cannon'],
		walls: [1, 2],
		guards: 1,
	}),
	drill({
		lesson: 'check.in2',
		goal: 'check',
		moves: [2, 2],
		mover: 'chariot',
		walls: [2, 2],
		guards: 1,
	}),
	drill({
		lesson: 'check.in2',
		goal: 'check',
		moves: [2, 2],
		extra: ['horse', 'cannon', 'soldier'],
		walls: [1, 2],
		guards: 2,
	}),
];
