import { drill } from '../beginner.ts';
import { generalInCheck, horsePinned, pinnedInCheck } from '../motifs-palace.ts';
import type { Course } from '../recipe.ts';

/** The pinned Horse looks able to take; a Chariot takes instead. */
const pin = drill({
	goal: 'capture',
	mover: 'chariot',
	extra: ['chariot'],
	extraNear: 3,
	walls: [1, 1],
	motif: horsePinned,
});

export const CHECK: Course = {
	'learn:check.give': drill({ goal: 'check', mover: 'chariot', walls: [1, 2], guards: 1 }),
	'familiar:check.give': drill({ goal: 'check', mover: 'horse', walls: [1, 2], guards: 1 }),
	'learn:check.pin': pin,
	'familiar:check.pin': pin,
	'learn:check.escape': drill({
		goal: 'capture',
		mover: 'chariot',
		walls: [1, 1],
		motif: (r, c) => generalInCheck(r, c, 'capture'),
	}),
	'familiar:check.escape': drill({
		goal: 'reach',
		mover: 'general',
		walls: [1, 1],
		motif: (r, c) => generalInCheck(r, c, 'step'),
	}),
	'check.counter': drill({
		goal: 'check',
		extra: ['chariot', 'horse'],
		extraNear: 4,
		walls: [1, 1],
		guards: 1,
		motif: (r, c) => generalInCheck(r, c, 'any'),
	}),
	'check.review': drill({
		goal: 'check',
		extra: ['chariot'],
		extraNear: 4,
		walls: [1, 1],
		motif: pinnedInCheck,
	}),
	'check.safe': drill({ goal: 'check', extra: ['chariot', 'horse'], walls: [1, 2], guards: 2 }),
};
