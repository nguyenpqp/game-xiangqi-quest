import type { Level } from '../level-types';
import { ENDLESS } from './endless';
import { SAGA } from './saga';

export const sagaLevels: readonly Level[] = SAGA;

/** The endless bank after the saga, ids from 101, played in order and then from its start again. */
export const endlessLevels: readonly Level[] = ENDLESS;

export function levelById(id: number): Level | undefined {
	return id <= sagaLevels.length ? sagaLevels[id - 1] : endlessLevels[id - sagaLevels.length - 1];
}
