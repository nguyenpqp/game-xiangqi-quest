import { describe, expect, it } from 'vitest';
import { type Level, levelById, SAGA_SIZE } from '../config';
import { resumeRound } from './match-round';

/** The first endless level: a full game. */
const ENDLESS = levelById(SAGA_SIZE + 1) as Level;

// The map and the board both load the kept game on every launch: one that throws locks the player out.
describe('a kept game that does not load', () => {
	it('is none on a level that is no full game, or with a move from an empty point', () => {
		const puzzle = levelById(5) as Level;
		expect(puzzle.kind).not.toBe('match');
		expect(resumeRound(puzzle, { level: 5, seed: 7, moves: [], hintUsed: false })).toBeNull();
		const kept = { level: ENDLESS.id, seed: 7, moves: ['e4e5'], hintUsed: false };
		expect(resumeRound(ENDLESS, kept)).toBeNull();
	});
});
