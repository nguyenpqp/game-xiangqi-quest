import { describe, expect, it } from 'vitest';
import { CHAPTERS } from '../../src/game/config/index.ts';
import { BOSS_MOVES, movesOf, RAMPS } from './ramp.ts';

const puzzleIds = (first: number, last: number) =>
	Array.from({ length: last - first }, (_, i) => first + i);

// The user asked each level of a chapter to need more moves than the one before: the first one, the second two.
describe('the move ramp', () => {
	it('has one entry for each puzzle of each chapter', () => {
		for (const c of CHAPTERS) expect(RAMPS[c.topic], `${c.topic}`).toHaveLength(c.last - c.first);
	});

	it('never lets a puzzle need fewer moves than the one before it, whatever each range yields', () => {
		for (const c of CHAPTERS) {
			const ranges = puzzleIds(c.first, c.last).map(movesOf);
			for (let i = 1; i < ranges.length; i++) {
				const [prev, cur] = [ranges[i - 1], ranges[i]] as [readonly number[], readonly number[]];
				expect(cur[0], `level ${c.first + i}`).toBeGreaterThanOrEqual(prev[1] as number);
			}
		}
	});

	it('starts each piece and check chapter with one move and its second puzzle with two, level 2 aside', () => {
		const pieces = CHAPTERS.filter((ch) => !ch.topic.startsWith('mate'));
		for (const c of pieces) expect(movesOf(c.first)).toEqual([1, 1]);
		for (const c of pieces.filter((ch) => ch.first !== 1))
			expect(movesOf(c.first + 1)).toEqual([2, 2]);
		expect(movesOf(2)).toEqual([1, 1]);
		expect(movesOf(3)).toEqual([2, 2]);
	});

	it('asks 4 to 5 moves of every boss and at most 4 of any puzzle', () => {
		for (const c of CHAPTERS) {
			expect(movesOf(c.last)).toEqual(BOSS_MOVES);
			for (const id of puzzleIds(c.first, c.last)) expect(movesOf(id)[1]).toBeLessThanOrEqual(4);
		}
	});
});
