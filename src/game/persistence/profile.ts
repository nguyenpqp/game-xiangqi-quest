import type { SaveDefinition } from '@zp/nibble';

/** The game's own data, one document the kit keeps; the best score, progress and seen ids are the kit's. */
export interface Profile {
	readonly gamesPlayed: number;
}

const DEFAULT_PROFILE: Profile = { gamesPlayed: 0 };

function nonNegativeInt(value: unknown, fallback: number): number {
	return typeof value === 'number' && Number.isFinite(value) && value >= 0
		? Math.floor(value)
		: fallback;
}

/** Saved data is untrusted (an old release, a hand edit): a bad field falls back alone, so the rest is kept. */
function parseProfile(raw: unknown): Profile {
	const saved = (raw ?? {}) as Partial<Record<keyof Profile, unknown>>;
	return { gamesPlayed: nonNegativeInt(saved.gamesPlayed, DEFAULT_PROFILE.gamesPlayed) };
}

export const profile: SaveDefinition<Profile> = {
	version: 1,
	defaults: DEFAULT_PROFILE,
	parse: parseProfile,
};
