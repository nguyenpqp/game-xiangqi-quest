import { describe, expect, it } from 'vitest';
import { CURRICULUM, type Level, type LevelRow } from '../../src/game/config/index.ts';
import { rowProblems } from './row-checks.ts';

const reviewId = (topic: LevelRow['topic']): number => {
	const row = CURRICULUM.find((r) => r.role === 'review' && r.topic === topic);
	if (!row) throw new Error(`no review of ${topic}`);
	return row.id;
};

/** A puzzle of the stored bank (FEN and line copied), placed on the row that holds it. */
const bank = (id: number, fen: string, goal: Level['goal'], solution: string[]): Level => ({
	id,
	kind: 'puzzle',
	fen,
	goal,
	minMoves: (solution.length + 1) / 2,
	moveLimit: (solution.length + 3) / 2,
	bot: 'line',
	solution,
});

const REVIEWS: readonly [string, Level][] = [
	[
		'elephant',
		bank(
			reviewId('elephant'),
			'9/9/4k4/4n4/6b2/6B2/4P4/9/5K3/9 w - - 0 1',
			{ type: 'reach', square: 83 },
			['g4e2', 'e6c5', 'e2c0'],
		),
	],
	[
		'advisor',
		bank(
			reviewId('advisor'),
			'9/9/5k3/9/9/2B6/1p7/5pp2/3K1n3/5A3 w - - 0 1',
			{ type: 'capture', square: 68 },
			['f0e1', 'b3a3', 'e1f2'],
		),
	],
	[
		'general',
		bank(
			reviewId('general'),
			'3k5/9/3a5/8P/9/9/9/9/9/3cK4 w - - 0 1',
			{ type: 'reach', square: 66 },
			['e0d0', 'd9d8', 'd0d1', 'd8d9', 'd1d2'],
		),
	],
];

// A review that replays a familiar route teaches nothing: it must need 2 rules of its chapter, a refusal in
// the form that bars the way to the goal.
describe('rowProblems: a review shows 2 of its rules', () => {
	it.each(REVIEWS)('refuses the %s review that shows one', (_, level) => {
		expect([...rowProblems(level)].some((p) => p.startsWith('the review shows 1 '))).toBe(true);
	});

	it('accepts the Chariot review whose line moves, captures and is blocked on the way', () => {
		const fork = bank(
			reviewId('chariot'),
			'4k4/4a4/5R3/4p4/9/9/9/8B/3K5/9 w - - 0 1',
			{ type: 'captureAll' },
			['f7e7', 'e6e5', 'e7e5', 'e9f9', 'e5e8'],
		);
		expect([...rowProblems(fork)].some((p) => p.startsWith('the review shows'))).toBe(false);
	});
});
