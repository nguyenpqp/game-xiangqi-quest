import { drill } from '../beginner.ts';
import { blockedStar, cannonFork, forkReady, openLine, twoScreens } from '../motifs.ts';
import type { Course } from '../recipe.ts';

const screen = drill({ goal: 'capture', mover: 'cannon', screen: 'any' });

export const CANNON: Course = {
	'learn:cannon.move': drill({ goal: 'reach', mover: 'cannon', walls: [1, 1] }),
	'familiar:cannon.move': drill({
		goal: 'reach',
		mover: 'cannon',
		walls: [2, 1],
		guards: 1,
		motif: blockedStar,
	}),
	'learn:cannon.screen': screen,
	'familiar:cannon.screen': screen,
	'cannon.ownScreen': drill({ goal: 'capture', mover: 'cannon', walls: [1, 1], screen: 'red' }),
	'cannon.makeScreen': drill({ goal: 'capture', uses: ['cannon'], walls: [1, 1], motif: openLine }),
	'cannon.moveScreen': drill({
		goal: 'capture',
		uses: ['cannon'],
		walls: [1, 1],
		motif: (r) => twoScreens(r, true),
	}),
	'cannon.withChariot': drill({
		goal: 'capture',
		uses: ['cannon', 'chariot'],
		extra: ['cannon', 'chariot'],
		extraNear: 3,
		walls: [1, 2],
	}),
	'cannon.fork': drill({
		goal: 'captureAll',
		mover: 'cannon',
		extra: ['chariot'],
		extraNear: 4,
		motif: cannonFork,
		accept: forkReady('cannon'),
	}),
	'cannon.twoScreens': drill({
		goal: 'capture',
		mover: 'cannon',
		walls: [1, 2],
		motif: (r) => twoScreens(r, false),
	}),
};
