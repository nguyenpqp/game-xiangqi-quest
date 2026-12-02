import { drill } from '../beginner.ts';
import { around, horseFrom } from '../drills.ts';
import { forkPair, forkReady, hiddenHorse, horseLeg } from '../motifs.ts';
import type { Course } from '../recipe.ts';

export const HORSE: Course = {
	'learn:horse.move': drill({ goal: 'capture', mover: 'horse', from: horseFrom }),
	'familiar:horse.move': drill({ goal: 'reach', mover: 'horse', walls: [2, 1], from: around(3) }),
	'familiar:horse.leg': drill({
		goal: 'capture',
		mover: 'horse',
		walls: [1, 1],
		motif: (r) => horseLeg(r, r.pick(['red', 'black'] as const)),
	}),
	'horse.legFree': drill({
		goal: 'capture',
		mover: 'horse',
		walls: [1, 1],
		motif: (r) => horseLeg(r, 'other'),
	}),
	'horse.avoidHobble': drill({
		goal: 'capture',
		mover: 'horse',
		walls: [2, 2],
		stuck: true,
		from: around(4),
	}),
	'horse.fork': drill({
		goal: 'captureAll',
		uses: ['horse'],
		extra: ['chariot'],
		extraNear: 4,
		motif: (r) => forkPair(r, 'horse'),
		accept: forkReady('horse'),
	}),
	'horse.unblock': drill({
		goal: 'capture',
		uses: ['horse'],
		walls: [1, 1],
		motif: (r) => horseLeg(r, 'red'),
	}),
	// Scan unlocks on this theme: a black Horse or Cannon lies in wait.
	'horse.hidden': drill({
		goal: 'capture',
		mover: 'horse',
		walls: [2, 2],
		stuck: true,
		motif: hiddenHorse,
	}),
	'horse.journey': drill({
		goal: 'capture',
		mover: 'horse',
		walls: [2, 2],
		guards: 1,
		stuck: true,
		from: around(4),
	}),
};
