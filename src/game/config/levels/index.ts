import { CURRICULUM } from '../curriculum';
import type { Level } from '../level-types';
import { matchOf } from '../match';
import { ENDGAMES } from './endgames';
import { ENDLESS } from './endless';
import { PLAYOUTS } from './playouts';
import { SAGA } from './saga';

const STORED = new Map([...SAGA, ...PLAYOUTS].map((level) => [level.id, level]));

/**
 * Every saga level by its row: a puzzle or an endgame from its generated bank, a full game from the row itself. A row
 * the generators have not filled yet is left out, so they can run; the bank's test names it.
 */
export const sagaLevels: readonly Level[] = CURRICULUM.flatMap((row) => {
	if (row.play?.kind === 'match') return [matchOf(row.id, row.play)];
	return STORED.get(row.id) ?? [];
});

/** The endless puzzle bank after the saga, ids from SAGA_SIZE + 1; the endless walk plays it on every other step. */
export const endlessLevels: readonly Level[] = ENDLESS;

/** The endgames vs the bot, played on the endless walk's other steps; entry k plays at Strength k % 5 + 1. */
export const endgameLevels: readonly Level[] = ENDGAMES;

/** A level by the id its bank stores; the game serves endless ids by the walk in `playableLevel`. */
export function levelById(id: number): Level | undefined {
	return id <= sagaLevels.length ? sagaLevels[id - 1] : endlessLevels[id - sagaLevels.length - 1];
}
