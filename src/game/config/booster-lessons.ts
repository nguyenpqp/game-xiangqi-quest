import { type CombineTheme, CURRICULUM } from './curriculum';

/** The combine theme each booster is taught on; the booster unlocks on that row. */
const BOOSTER_LESSONS = {
	hint: 'chariot.unguarded',
	undo: 'chariot.bait',
	scan: 'horse.hidden',
} as const satisfies Record<string, CombineTheme>;

export type BoosterId = keyof typeof BOOSTER_LESSONS;

export const BOOSTERS = Object.keys(BOOSTER_LESSONS) as BoosterId[];

/** The level of the booster's lesson: the first combine row of its theme. */
export function boosterLessonAt(booster: BoosterId): number {
	const theme = BOOSTER_LESSONS[booster];
	const row = CURRICULUM.find((r) => r.role === 'combine' && r.theme === theme);
	if (!row) throw new Error(`no combine row teaches ${theme}`);
	return row.id;
}
