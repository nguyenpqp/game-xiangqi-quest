import type { Level } from '../level-types';
import { ENDGAMES } from './endgames';
import { ENDLESS } from './endless';
import { SAGA } from './saga';

export const sagaLevels: readonly Level[] = SAGA;

/** The endless puzzle bank after the saga, ids from SAGA_SIZE + 1; the endless walk plays it on every other step. */
export const endlessLevels: readonly Level[] = ENDLESS;

/** The endgames vs the bot, played on the endless walk's other steps; entry k plays at Strength k % 5 + 1. */
export const endgameLevels: readonly Level[] = ENDGAMES;

/** A level by the id its bank stores; the game serves endless ids by the walk in `playableLevel`. */
export function levelById(id: number): Level | undefined {
	return id <= sagaLevels.length ? sagaLevels[id - 1] : endlessLevels[id - sagaLevels.length - 1];
}
