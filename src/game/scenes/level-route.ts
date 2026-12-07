import { isWelcome, type Level, levelById, sagaLevels, WELCOME_LEVEL } from '../config';
import { ENDLESS_NODE } from './map-layout';

/** The level to play for a level id: 0 is the welcome, which the kit never sees as a level; any other id is `levelById`'s. */
export function playableLevel(id: number): Level | undefined {
	return isWelcome(id) ? WELCOME_LEVEL : levelById(id);
}

/** What the board scene starts with: a level id. */
export interface BoardData {
	readonly level?: number;
}

/** The level `data` names; an unknown one plays saga level 1. */
export const boardLevel = (data: BoardData): Level =>
	playableLevel(data.level ?? 1) ?? (sagaLevels[0] as Level);

export function isOpen(id: number, next: number): boolean {
	return id <= next;
}

/** The node whose tap goes on with the full game the Save keeps for level `kept`; null when no tap would. */
export function resumeNode(kept: number | null, next: number): number | null {
	if (kept === null) return null;
	const node = Math.min(kept, ENDLESS_NODE);
	return isOpen(node, next) && levelOfNode(node, next) === kept ? node : null;
}

/** The level a tap on a node starts: a saga node plays its own level, the Endless node the next one to clear. */
export function levelOfNode(id: number, next: number): number {
	return id === ENDLESS_NODE ? Math.max(next, ENDLESS_NODE) : id;
}
