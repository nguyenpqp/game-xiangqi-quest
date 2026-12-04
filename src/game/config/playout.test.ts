import { describe, expect, it } from 'vitest';
import { CHAPTER_ROWS } from './curriculum';

// Draft r12-r13 §2.5: the rows step back from the end of a game to its start, so each round asks a little more.
describe('A whole game', () => {
	const rows = CHAPTER_ROWS.game;

	it('plays every row out against the bot: endgames at Strength 1 to 3, then full games', () => {
		expect(rows.map((r) => r.play?.kind)).toEqual(
			['endgame', 'endgame', 'endgame'].concat(Array(7).fill('match')),
		);
		expect(
			rows.map((r) => (r.play?.kind === 'endgame' ? r.play.strength : null)).slice(0, 3),
		).toEqual([1, 2, 3]);
	});

	it('gives black fewer odds on each full game until none, and a stronger bot at the review and the boss', () => {
		const games = rows.flatMap((r) => (r.play?.kind === 'match' ? [r.play] : []));
		const odds = games.map((p) => p.odds?.length ?? 0);
		expect(odds).toEqual([...odds].sort((a, b) => b - a));
		expect(odds.slice(-3)).toEqual([0, 0, 0]);
		expect(games.map((p) => p.rung)).toEqual([2, 2, 2, 2, 2, 3, 4]);
	});
});
