import type { Kind, Square } from '../../../src/game/logic/xiangqi/index.ts';
import { drill } from '../beginner.ts';
import { BLACK_HALF } from '../board.ts';
import { around, beside } from '../drills.ts';
import { soldierBehind, soldierFront } from '../motifs-field.ts';
import type { Course } from '../recipe.ts';

/** Across the river: a black piece a soldier can take from beside it. */
const acrossRiver = { kinds: ['soldier', 'horse', 'cannon'] as Kind[], area: BLACK_HALF };

const forward = (ahead: number) =>
	drill({
		goal: 'capture',
		mover: 'soldier',
		walls: [0, 1],
		motif: (r, c) => soldierFront(r, c, ahead),
	});
const sideways = (from: (t: Square) => readonly Square[]) =>
	drill({ goal: 'capture', mover: 'soldier', walls: [1, 1], target: acrossRiver, from });
const noBack = drill({ goal: 'capture', mover: 'soldier', walls: [1, 1], motif: soldierBehind });

export const SOLDIER: Course = {
	'learn:soldier.forward': forward(1),
	'familiar:soldier.forward': forward(2),
	'learn:soldier.sideways': sideways(beside),
	'familiar:soldier.sideways': sideways(around(2)),
	'learn:soldier.noBack': noBack,
	'familiar:soldier.noBack': noBack,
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
