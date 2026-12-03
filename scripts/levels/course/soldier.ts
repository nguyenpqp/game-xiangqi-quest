import { fileOf, type Kind, rankOf, type Square } from '../../../src/game/logic/xiangqi/index.ts';
import { drill } from '../beginner.ts';
import { BLACK_HALF } from '../board.ts';
import { around, beside, type Drill } from '../drills.ts';
import { rankRunner, soldierAhead, soldierBehind, soldierFront } from '../motifs-field.ts';
import { type Course, near } from '../recipe.ts';

/** Across the river: a black piece a soldier can take from beside it. */
const acrossRiver = { kinds: ['soldier', 'horse', 'cannon'] as Kind[], area: BLACK_HALF };

/** Two points from the target along its rank: one sideways step, then the capture. */
const twoAside = (t: Square) =>
	near(t, 2).filter((s) => rankOf(s) === rankOf(t) && Math.abs(fileOf(s) - fileOf(t)) === 2);

const ahead = (n: number) =>
	drill({ goal: 'reach', mover: 'soldier', motif: (r) => soldierAhead(r, n) });
const chariotFront: NonNullable<Drill['motif']> = (r, c) => soldierFront(r, c, 1, ['chariot']);
const sideways = (from: (t: Square) => readonly Square[]) =>
	drill({ goal: 'capture', mover: 'soldier', walls: [1, 1], target: acrossRiver, from });
const noBack = (from: (t: Square) => readonly Square[], below: boolean) =>
	drill({
		goal: 'capture',
		mover: 'soldier',
		motif: (r, c) => soldierBehind(r, c, from, below),
	});

export const SOLDIER: Course = {
	'learn:soldier.forward': ahead(1),
	'familiar:soldier.forward': ahead(2),
	'learn:soldier.forward:capture': drill({
		goal: 'capture',
		mover: 'soldier',
		motif: chariotFront,
	}),
	'familiar:soldier.forward:capture': drill({
		goal: 'reach',
		mover: 'soldier',
		motif: (r, c) => {
			const m = chariotFront(r, c);
			return m && { ...m, t: m.t - 9, star: [m.t - 9] };
		},
	}),
	'learn:soldier.sideways': sideways(beside),
	'familiar:soldier.sideways': sideways(around(2)),
	'learn:soldier.noBack': noBack(beside, false),
	'familiar:soldier.noBack': noBack(twoAside, false),
	'soldier.withChariot': drill({
		goal: 'capture',
		uses: ['soldier', 'chariot'],
		extra: ['soldier', 'chariot'],
		extraNear: 3,
		walls: [1, 2],
		target: acrossRiver,
	}),
	'soldier.flee': drill({ goal: 'capture', mover: 'chariot', motif: rankRunner }),
	'soldier.review': noBack(around(3), true),
};
