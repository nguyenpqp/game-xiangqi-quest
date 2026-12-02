import {
	endgameLevels,
	endlessLevels,
	isWelcome,
	type Level,
	levelById,
	sagaLevels,
	WELCOME_LEVEL,
} from '../config';
import { ENDLESS_NODE } from './map-layout';

/**
 * The level to play for a level id: 0 is the welcome, which the kit never sees as a level. Saga ids are the saga's; ids past it
 * alternate a puzzle of the endless bank with an endgame vs the bot, each bank in order and from its start again at its end,
 * so Next never runs out. The copy takes the walked id, which the kit records as cleared.
 */
export function playableLevel(id: number): Level | undefined {
	if (isWelcome(id)) return WELCOME_LEVEL;
	if (!Number.isInteger(id) || id < 1) return undefined;
	if (id <= sagaLevels.length) return levelById(id);
	const step = id - ENDLESS_NODE;
	const bank = step % 2 === 0 ? endlessLevels : endgameLevels;
	return { ...(bank[Math.floor(step / 2) % bank.length] as Level), id };
}

export function isOpen(id: number, next: number): boolean {
	return id <= next;
}

/** The level a tap on a node starts: a saga node plays its own level, the Endless node the next one to clear. */
export function levelOfNode(id: number, next: number): number {
	return id === ENDLESS_NODE ? Math.max(next, ENDLESS_NODE) : id;
}
