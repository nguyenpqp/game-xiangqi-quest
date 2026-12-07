import type { SaveDefinition } from '@zp/nibble';
import { SAGA_SIZE } from '../config';
import { isMoveKey } from '../logic/xiangqi';

/** A full game in play as the Save keeps it: enough to play it again move by move, with no search. */
export interface KeptGame {
	readonly level: number;
	readonly seed: number;
	readonly moves: readonly string[];
	readonly hintUsed: boolean;
}

export interface Profile {
	readonly gamesPlayed: number;
	/** Fails in a row per level id, since the level's last win; a level at 0 has no entry. */
	readonly failStreaks: Readonly<Record<string, number>>;
	/** The full game in play, kept on red's turn so it goes on after the app closes; null when none. */
	readonly game: KeptGame | null;
}

const DEFAULT_PROFILE: Profile = { gamesPlayed: 0, failStreaks: {}, game: null };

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

const whole = (n: unknown): n is number => typeof n === 'number' && Number.isInteger(n) && n >= 0;

/** The kept game's shape, each move an ICCS key; the moves are checked as it is played again (`resumeRound`). */
function parseGame(value: unknown): KeptGame | null {
	const { level, seed, moves, hintUsed } = (value ?? {}) as Partial<
		Record<keyof KeptGame, unknown>
	>;
	const keys = Array.isArray(moves) && moves.every((m) => typeof m === 'string' && isMoveKey(m));
	return whole(level) && whole(seed) && keys && typeof hintUsed === 'boolean'
		? { level, seed, moves: moves as string[], hintUsed }
		: null;
}

/** Saved data is untrusted (an old release, a hand edit): a bad field falls back alone, so the rest is kept. */
function parseProfile(raw: unknown): Profile {
	const saved = (raw ?? {}) as Partial<Record<keyof Profile, unknown>>;
	return {
		gamesPlayed: nonNegativeInt(saved.gamesPlayed, DEFAULT_PROFILE.gamesPlayed),
		failStreaks: streaks(saved.failStreaks),
		game: parseGame(saved.game),
	};
}

/** A version 5 streak past the saga counted fails on an endless puzzle or endgame: the same id is now a full game. */
function sagaStreaks(old: unknown): unknown {
	const { failStreaks } = (old ?? {}) as { readonly failStreaks?: unknown };
	if (typeof failStreaks !== 'object' || failStreaks === null) return old;
	const kept = Object.entries(failStreaks).filter(([id]) => Number(id) <= SAGA_SIZE);
	return { ...(old as object), failStreaks: Object.fromEntries(kept) };
}

export const profile: SaveDefinition<Profile> = {
	version: 6,
	defaults: DEFAULT_PROFILE,
	parse: parseProfile,
	// Versions 1 to 4 keyed streaks by the level ids of a shorter saga (100, 112, 122, then 132 levels); now each id names another level.
	migrate: (old, from) => {
		if (from < 5) return { ...(old as object), failStreaks: {} };
		return from < 6 ? sagaStreaks(old) : old;
	},
};

export function failStreak(p: Profile, level: number): number {
	return p.failStreaks[level] ?? 0;
}

export const withGame = (p: Profile, game: KeptGame | null): Profile => ({ ...p, game });

export function withFailStreak(p: Profile, level: number, count: number): Profile {
	const { [level]: _, ...rest } = p.failStreaks;
	return { ...p, failStreaks: count > 0 ? { ...rest, [level]: count } : rest };
}
