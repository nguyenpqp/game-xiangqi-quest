import { drill } from '../beginner.ts';
import { elephantEye, elephantRiver } from '../motifs-field.ts';
import { twinMovers } from '../motifs-shots.ts';
import type { Course } from '../recipe.ts';
import { home, team } from './home.ts';

const river = drill({ goal: 'reach', mover: 'elephant', walls: [1, 1], motif: elephantRiver });

export const ELEPHANT: Course = {
	'learn:elephant.move': drill({ ...home('elephant', 2), walls: [1, 1] }),
	'familiar:elephant.move': drill({ ...home('elephant', 4), walls: [2, 1] }),
	'learn:elephant.eye': drill({
		goal: 'capture',
		mover: 'elephant',
		motif: (r, c) => twinMovers(r, c, 'elephant'),
	}),
	'familiar:elephant.eye': drill({
		goal: 'reach',
		mover: 'elephant',
		walls: [1, 1],
		motif: elephantEye,
	}),
	'learn:elephant.river': river,
	'familiar:elephant.river': river,
	'elephant.guard': drill({ ...home('elephant', 2), walls: [2, 1] }),
	'elephant.combine': drill({ ...team('elephant'), extraNear: 6, walls: [1, 2], guards: 1 }),
	'elephant.review': river,
};
