import { shapedMate } from '../mates.ts';
import type { Course } from '../recipe.ts';

const doubleChariot = shapedMate('mate.doubleChariot', 0);
const horseCannon = shapedMate('mate.horseCannon', 0);

/** Mate in 2 to 3: the trough mate's recipe is mate1's, at the row's move count. */
export const MATE23: Course = {
	'learn:mate.doubleChariot': doubleChariot,
	'familiar:mate.doubleChariot': doubleChariot,
	'learn:mate.horseCannon': horseCannon,
	'familiar:mate.horseCannon': horseCannon,
	'learn:mate.doubleCannon': shapedMate('mate.doubleCannon', 0),
	'familiar:mate.doubleCannon': shapedMate('mate.doubleCannon', 1),
	'mate.bottomChariot': shapedMate('mate.bottomChariot', 1),
	'mate.doubleCannon': shapedMate('mate.doubleCannon', 1),
	'mate.doubleChariot': shapedMate('mate.doubleChariot', 1),
	'mate.horseCannon': shapedMate('mate.horseCannon', 2),
};
