import { drill, targetStuck } from '../beginner.ts';
import { ALL } from '../board.ts';
import { around, horseFrom, type Motif } from '../drills.ts';
import { forkPair, forkReady, hiddenHorse, horseLeg } from '../motifs.ts';
import { legJourney } from '../motifs-horse.ts';
import { twinMovers } from '../motifs-shots.ts';
import { type Course, piece } from '../recipe.ts';
import type { Rng } from '../rng.ts';

/** A Horse one jump from the star. */
function oneJump(rng: Rng): Motif {
	const t = rng.pick(ALL);
	return { pieces: [piece('red', 'horse', horseFrom(t))], t, star: [t] };
}

export const HORSE: Course = {
	'learn:horse.move': drill({ goal: 'reach', mover: 'horse', motif: oneJump }),
	'familiar:horse.move': drill({ goal: 'reach', mover: 'horse', walls: [2, 1], from: around(3) }),
	'learn:horse.move:capture': drill({ goal: 'capture', mover: 'horse', from: horseFrom }),
	'familiar:horse.move:capture': drill({ goal: 'capture', mover: 'horse', from: around(3) }),
	'learn:horse.leg': drill({
		goal: 'capture',
		mover: 'horse',
		motif: (r, c) => twinMovers(r, c, 'horse'),
	}),
	'familiar:horse.leg': drill({
		goal: 'capture',
		mover: 'horse',
		stuck: true,
		walls: [0, 1],
		motif: (r, c) => twinMovers(r, c, 'horse', true),
	}),
	'horse.legFree': drill({
		goal: 'capture',
		mover: 'horse',
		walls: [1, 1],
		motif: (r, c) => horseLeg(r, c, 'other'),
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
		motif: (r, c) => forkPair(r, c, 'horse'),
		accept: forkReady('horse'),
	}),
	'horse.unblock': drill({
		goal: 'capture',
		uses: ['horse', 'chariot'],
		walls: [0, 3],
		motif: (r, c) => horseLeg(r, c, 'red', ['chariot']),
		// The target can run, so stepping off the leg and taking at once is not the whole answer.
		accept: (s) => !targetStuck(s),
	}),
	// Scan unlocks on this theme: a black Horse or Cannon lies in wait.
	'horse.hidden': drill({
		goal: 'capture',
		mover: 'horse',
		walls: [2, 2],
		stuck: true,
		motif: hiddenHorse,
	}),
	'horse.withCannon': drill({
		goal: 'capture',
		uses: ['horse', 'cannon'],
		extra: ['horse', 'cannon'],
		extraNear: 3,
		walls: [0, 2],
	}),
	// The Horse starts one jump from the target with a black piece on that jump's leg, so it goes round.
	'horse.journey': drill({
		goal: 'capture',
		mover: 'horse',
		guards: 1,
		motif: legJourney,
	}),
};
