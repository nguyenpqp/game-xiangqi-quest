import type { Kind } from '../../../src/game/logic/xiangqi/index.ts';
import { drill } from '../beginner.ts';
import { BLACK_HALF, rect } from '../board.ts';
import { beside } from '../drills.ts';
import { soldierBehind, soldierFront } from '../motifs-field.ts';
import { type Course, near } from '../recipe.ts';

/** Across the river: a black piece a soldier can take from beside it. */
const acrossRiver = { kinds: ['soldier', 'horse', 'cannon'] as Kind[], area: BLACK_HALF };
const PALACE = rect(3, 5, 0, 2);

const forward = drill({ goal: 'capture', mover: 'soldier', walls: [0, 1], motif: soldierFront });
const sideways = drill({
	goal: 'capture',
	mover: 'soldier',
	walls: [1, 1],
	target: acrossRiver,
	from: beside,
});
const noBack = drill({ goal: 'capture', mover: 'soldier', walls: [1, 1], motif: soldierBehind });

export const SOLDIER: Course = {
	'learn:soldier.forward': forward,
	'familiar:soldier.forward': forward,
	'learn:soldier.sideways': sideways,
	'familiar:soldier.sideways': sideways,
	'learn:soldier.noBack': noBack,
	'familiar:soldier.noBack': noBack,
	'soldier.press': drill({
		goal: 'reach',
		mover: 'soldier',
		walls: [1, 1],
		motif: (rng) => {
			const t = rng.pick(PALACE);
			return { pieces: [{ side: 'red', kind: 'soldier', area: near(t, 3) }], t, star: [t] };
		},
	}),
	'soldier.withChariot': drill({
		goal: 'capture',
		uses: ['soldier', 'chariot'],
		extra: ['soldier', 'chariot'],
		extraNear: 3,
		walls: [1, 2],
		target: acrossRiver,
	}),
	'soldier.review': noBack,
};
