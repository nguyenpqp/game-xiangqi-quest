import { levelById } from '../config';
import type { Kind } from '../logic/xiangqi';
import { ENDLESS_NODE, isBoss, SAGA_COUNT } from './map-layout';

/** What the map plays as it opens: the scene after a boss, then the marker's walk to the node just unlocked. */
export interface Journey {
	readonly cutscene: number | null;
	readonly walkFrom: number | null;
}

/** What the scene after a boss shows: the piece kinds taught next, or a line for a stage that teaches no new piece. */
export interface Lesson {
	readonly kinds: readonly Kind[];
	readonly line: 'cutscene.mate1' | 'cutscene.mate23' | null;
}

const MATE_LINES: Record<number, Lesson['line']> = { 40: 'cutscene.mate1', 50: 'cutscene.mate23' };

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
	const boss = isBoss(cleared) && cleared < SAGA_COUNT && !seen(cutsceneSeenId(cleared));
	const opened = shownNext !== null && next > shownNext && next <= ENDLESS_NODE;
	return { cutscene: boss ? cleared : null, walkFrom: opened ? cleared : null };
}

/** The kinds the levels after `boss` teach, in order, up to the next boss. */
export function lessonAfter(boss: number): Lesson {
	const kinds: Kind[] = [];
	for (let id = boss + 1; id < boss + 10; id++) {
		const kind = levelById(id)?.teach;
		if (kind && !kinds.includes(kind)) kinds.push(kind);
	}
	return { kinds, line: kinds.length > 0 ? null : (MATE_LINES[boss] ?? null) };
}
