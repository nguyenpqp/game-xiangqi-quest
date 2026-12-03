import { drill } from '../beginner.ts';
import { pinned, pinnedByGeneral } from '../drills.ts';
import { generalsFace } from '../motifs-palace.ts';
import type { Course } from '../recipe.ts';
import { home, team } from './home.ts';

/** The red General walks `steps` steps to the goal point, past a capture the facing Generals refuse. */
const face = (steps: number) =>
	drill({
		goal: 'reach',
		mover: 'general',
		walls: [1, 1],
		motif: (r, c) => generalsFace(r, c, steps),
	});

export const GENERAL: Course = {
	'learn:general.move': drill({ ...home('general', 1), walls: [1, 0] }),
	'familiar:general.move': drill({ ...home('general', 2), walls: [2, 1] }),
	'learn:general.face': face(1),
	'familiar:general.face': face(2),
	'general.pin': drill({
		goal: 'capture',
		mover: 'chariot',
		target: pinned,
		accept: pinnedByGeneral,
	}),
	'general.combine': drill(team('general')),
	'general.review': face(3),
};
