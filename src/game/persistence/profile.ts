import type { SaveDefinition } from '@zp/nibble';

export interface Profile {
	readonly gamesPlayed: number;
	/** Fails in a row per level id, since the level's last win; a level at 0 has no entry. */
	readonly failStreaks: Readonly<Record<string, number>>;
}

const DEFAULT_PROFILE: Profile = { gamesPlayed: 0, failStreaks: {} };

function nonNegativeInt(value: unknown, fallback: number): number {
	return typeof value === 'number' && Number.isFinite(value) && value >= 0
		? Math.floor(value)
		: fallback;
}

function streaks(value: unknown): Profile['failStreaks'] {
	if (typeof value !== 'object' || value === null) return {};
	const out: Record<string, number> = {};
	for (const [level, count] of Object.entries(value)) {
		const n = nonNegativeInt(count, 0);
		if (n > 0) out[level] = n;
	}
	return out;
}

/** Saved data is untrusted (an old release, a hand edit): a bad field falls back alone, so the rest is kept. */
function parseProfile(raw: unknown): Profile {
	const saved = (raw ?? {}) as Partial<Record<keyof Profile, unknown>>;
	return {
		gamesPlayed: nonNegativeInt(saved.gamesPlayed, DEFAULT_PROFILE.gamesPlayed),
		failStreaks: streaks(saved.failStreaks),
	};
}

export const profile: SaveDefinition<Profile> = {
	version: 5,
	defaults: DEFAULT_PROFILE,
	parse: parseProfile,
	// Each version keyed streaks by the level ids of a shorter saga (100, 112, 122, then 132 levels); now each id names another level.
	migrate: (old, from) => (from < 5 ? { ...(old as object), failStreaks: {} } : old),
};

export function failStreak(p: Profile, level: number): number {
	return p.failStreaks[level] ?? 0;
}

export function withFailStreak(p: Profile, level: number, count: number): Profile {
	const { [level]: _, ...rest } = p.failStreaks;
	return { ...p, failStreaks: count > 0 ? { ...rest, [level]: count } : rest };
}
