import type { Level } from '../level-types';
import { ENDLESS } from './endless';
import { SAGA } from './saga';

/** Levels 1..60 in play order, each proved by the offline solver in `scripts/levels`. */
export const sagaLevels: readonly Level[] = SAGA;

/** The endless bank after the saga, ids from 61, played in order and then from its start again. */
export const endlessLevels: readonly Level[] = ENDLESS;

/** The saga or endless level with this id, or undefined past the bank. */
export function levelById(id: number): Level | undefined {
	return id <= sagaLevels.length ? sagaLevels[id - 1] : endlessLevels[id - sagaLevels.length - 1];
}
