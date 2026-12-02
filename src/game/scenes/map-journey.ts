import { isBoss, SAGA_SIZE } from '../config';
import { ENDLESS_NODE, WELCOME_NODE } from './map-layout';

/** What the map plays as it opens: the scene after a boss, then the marker's walk to the node just unlocked. */
export interface Journey {
	readonly cutscene: number | null;
	readonly walkFrom: number | null;
}

/** Marked at the first win of the welcome, level 0. */
export const WELCOME_SEEN = 'welcome.cleared';

/** The node the marker stands on: the welcome's until the player cleared it or any saga level, then the next level. */
export function markerNode(next: number, seen: (id: string) => boolean): number {
	return next > 1 || seen(WELCOME_SEEN) ? Math.min(next, ENDLESS_NODE) : WELCOME_NODE;
}

export function cutsceneSeenId(boss: number): string {
	return `cutscene.boss.${boss}`;
}

/**
 * `shownNext` is the next level the map showed last in this session, null before its first showing. The walk runs only
 * when a level opened since; the boss scene runs once per boss, while that boss is the level just cleared.
 */
export function planJourney(
	shownNext: number | null,
	next: number,
	seen: (id: string) => boolean,
): Journey {
	const cleared = next - 1;
	const boss = isBoss(cleared) && cleared < SAGA_SIZE && !seen(cutsceneSeenId(cleared));
	const opened = shownNext !== null && next > shownNext && next <= ENDLESS_NODE;
	return { cutscene: boss ? cleared : null, walkFrom: opened ? cleared : null };
}

/** The node the map opens on: the walk's start, else the level Next is about to start, else the marker's node. */
export function openingFocus(plan: Journey, here: number, playAfter: number | null): number {
	if (plan.walkFrom !== null) return plan.walkFrom;
	return playAfter === null ? here : Math.min(playAfter, ENDLESS_NODE);
}
