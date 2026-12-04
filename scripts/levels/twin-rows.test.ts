import { expect, it } from 'vitest';
import { type Level, type LevelRow, learnLevelOf, rowOf } from '../../src/game/config/index.ts';
import { boardProblems } from './board-checks.ts';

const learn = learnLevelOf('cannon.move');

/** The problems of a board on the Cannon's learn row, with ranks 2 and 3 of black's half as given. */
const problemsOn = (rank2: string, rank3: string): string[] => {
	const level: Level = {
		id: learn,
		kind: 'puzzle',
		fen: `3k5/9/${rank2}/${rank3}/9/9/9/9/9/R3K4 w - - 0 1`,
		goal: { type: 'reach', square: 0 },
		minMoves: 1,
		moveLimit: 3,
		bot: 'line',
		solution: [],
	};
	return [...boardProblems(level, rowOf(learn) as LevelRow)];
};

// The user (R17): the twin rows teach the black character, and the point a real game starts it on. A second black
// piece of the kind, as the screen of L27 was, hides which one is the twin.
it('refuses a twin row that does not hold 1 black twin, on a start point', () => {
	const missing = 'its twin row does not hold 1 black cannon, on a start point';
	expect(problemsOn('9', '9')).toEqual([missing]);
	expect(problemsOn('9', '1c7')).toEqual([missing]);
	expect(problemsOn('1C7', '9')).toEqual([missing]);
	expect(problemsOn('7c1', '3c5')).toEqual([missing]);
	expect(problemsOn('1c5c1', '9')).toEqual([missing]);
	expect(problemsOn('7c1', '9')).toEqual([]);
	expect(problemsOn('1c7', '9')).toEqual([]);
});
