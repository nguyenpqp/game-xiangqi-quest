import { drill } from '../beginner.ts';
import { openLine } from '../motifs.ts';
import { pocketShot, rankFork, soldierWall } from '../motifs-cannon.ts';
import { backRankPair, cannonShot, screensAround } from '../motifs-shots.ts';
import type { Course } from '../recipe.ts';
import { longRank } from './chariot.ts';

const screen = drill({ goal: 'capture', mover: 'cannon', screen: 'any' });

export const CANNON: Course = {
	'learn:cannon.move': drill({
		goal: 'reach',
		mover: 'cannon',
		walls: [1, 1],
		accept: ({ at: [c = 0], goal }) => 'square' in goal && longRank(c, goal.square),
	}),
	'familiar:cannon.move': drill({
		goal: 'reach',
		mover: 'cannon',
		motif: soldierWall,
	}),
	'learn:cannon.screen': drill({ goal: 'capture', mover: 'cannon', motif: cannonShot }),
	'familiar:cannon.screen': screen,
	'cannon.ownScreen': drill({ goal: 'capture', mover: 'cannon', walls: [1, 1], screen: 'red' }),
	'cannon.makeScreen': drill({ goal: 'capture', mover: 'cannon', walls: [0, 1], motif: openLine }),
	'cannon.overWall': drill({ goal: 'capture', mover: 'cannon', motif: pocketShot }),
	'cannon.moveScreen': drill({ goal: 'capture', uses: ['cannon', 'chariot'], motif: backRankPair }),
	'cannon.withChariot': drill({
		goal: 'capture',
		uses: ['cannon', 'chariot'],
		extra: ['cannon', 'chariot'],
		extraNear: 3,
		walls: [1, 2],
	}),
	'cannon.fork': drill({
		goal: 'captureAll',
		uses: ['cannon', 'chariot'],
		motif: rankFork,
	}),
	'cannon.twoScreens': drill({
		goal: 'capture',
		mover: 'cannon',
		walls: [0, 1],
		motif: screensAround,
	}),
};
