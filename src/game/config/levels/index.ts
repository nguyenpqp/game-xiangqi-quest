import { SAGA_SIZE } from '../chapters';
import { CURRICULUM } from '../curriculum';
import type { Level } from '../level-types';
import { endlessRung, matchOf } from '../match';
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

/** A level by its id: a saga level, or past the saga an endless full game from the start at `endlessRung`. */
export function levelById(id: number): Level | undefined {
	if (!Number.isInteger(id) || id < 1) return undefined;
	return id <= SAGA_SIZE ? sagaLevels[id - 1] : matchOf(id, { rung: endlessRung(id) });
}
