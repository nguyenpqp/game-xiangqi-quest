import { fileOf, rankOf, type Square } from '../../../src/game/logic/xiangqi/index.ts';
import { drill, targetStuck } from '../beginner.ts';
import { rect } from '../board.ts';
import { around, horseFrom } from '../drills.ts';
import { forkPair, forkReady, hiddenHorse, horseLeg } from '../motifs.ts';
import { twinMovers } from '../motifs-shots.ts';
import { type Course, near } from '../recipe.ts';

/** Points that a Horse can take the target from only in an odd number of jumps, three at the fewest. */
function oddJumps(t: Square): Square[] {
	const oneJump = horseFrom(t);
	return near(t, 4).filter(
		(s) => (fileOf(s) + rankOf(s) + fileOf(t) + rankOf(t)) % 2 === 1 && !oneJump.includes(s),
	);
}

export const HORSE: Course = {
	'learn:horse.move': drill({ goal: 'capture', mover: 'horse', from: horseFrom }),
	'familiar:horse.move': drill({ goal: 'reach', mover: 'horse', walls: [2, 1], from: around(3) }),
	'learn:horse.leg': drill({
		goal: 'capture',
		mover: 'horse',
		motif: (r) => twinMovers(r, 'horse'),
	}),
	'familiar:horse.leg': drill({
		goal: 'capture',
		mover: 'horse',
		stuck: true,
		walls: [0, 1],
		motif: (r) => twinMovers(r, 'horse', true),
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
		walls: [1, 1],
		stuck: true,
		// Clear of the black palace, where the fastest jumps would give check.
		target: { kinds: ['soldier', 'horse', 'elephant'], area: rect(0, 8, 3, 9) },
		from: oddJumps,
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
		uses: ['horse', 'chariot'],
		walls: [0, 2],
		motif: (r) => horseLeg(r, 'red', ['chariot']),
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
	'horse.journey': drill({
		goal: 'capture',
		mover: 'horse',
		walls: [2, 2],
		guards: 1,
		stuck: true,
		from: around(4),
	}),
};
