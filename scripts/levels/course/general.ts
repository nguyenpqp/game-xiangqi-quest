import { drill } from '../beginner.ts';
import { pinned, pinnedByGeneral } from '../drills.ts';
import {
	facingBlock,
	facingPin,
	facingPrey,
	generalPen,
	generalPrey,
	generalStar,
} from '../motifs-general.ts';
import type { Course } from '../recipe.ts';
import { team } from './home.ts';

const star = (n: number) =>
	drill({ goal: 'reach', mover: 'general', motif: (r) => generalStar(r, n) });

export const GENERAL: Course = {
	'learn:general.move': star(1),
	'familiar:general.move': star(2),
	'learn:general.move:capture': drill({
		goal: 'capture',
		mover: 'general',
		motif: (r, c) => generalPrey(r, c, 1),
	}),
	'familiar:general.move:capture': drill({ goal: 'capture', mover: 'general', motif: generalPen }),
	'learn:general.face': drill({ goal: 'capture', motif: (r, c) => facingPrey(r, c, 1) }),
	'familiar:general.face': drill({ goal: 'capture', walls: [0, 1], motif: facingPin }),
	'general.pin': drill({
		goal: 'capture',
		mover: 'chariot',
		target: pinned,
		accept: pinnedByGeneral,
	}),
	'general.combine': drill(team('general')),
	'general.review': drill({ goal: 'capture', uses: ['general'], motif: facingBlock }),
};
