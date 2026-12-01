import { endlessLevels, type Level, levelById, sagaLevels } from '../config';
import { ENDLESS_NODE } from './map-layout';

/**
 * The level to play for a kit level id. Saga ids are the saga's; ids from 61 walk the endless bank in order and
 * start it again at its end, so Next never runs out. The copy takes the walked id, which the kit records as cleared.
 */
export function playableLevel(id: number): Level | undefined {
	if (!Number.isInteger(id) || id < 1) return undefined;
	if (id <= sagaLevels.length) return levelById(id);
	const index = (id - ENDLESS_NODE) % endlessLevels.length;
	return { ...(endlessLevels[index] as Level), id };
}

/** A node is open when its level is the next one to clear or earlier. */
export function isOpen(id: number, next: number): boolean {
	return id <= next;
}

/** The level a tap on a node starts: a saga node plays its own level, the Endless node the next one to clear. */
export function levelOfNode(id: number, next: number): number {
	return id === ENDLESS_NODE ? Math.max(next, ENDLESS_NODE) : id;
}
