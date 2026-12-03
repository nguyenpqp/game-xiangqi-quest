import { noMoves, shapedMate } from '../mates.ts';
import type { Course } from '../recipe.ts';

/** Mate in 1 shows each mate once among few defenders; a later level of a mate stands among more. */
export const MATE1: Course = {
	'learn:mate.one': shapedMate('mate.bottomChariot', 0),
	'familiar:mate.one': shapedMate('mate.bottomChariot', 1),
	'learn:mate.noMoves': noMoves(0),
	'familiar:mate.noMoves': noMoves(1),
	'mate.faceGeneral': shapedMate('mate.faceGeneral', 1),
	'mate.trough': shapedMate('mate.trough', 1),
	'mate.soldier': shapedMate('mate.soldier', 2),
};
