import { describe, expect, it } from 'vitest';
import {
	boosterLessonAt,
	CURRICULUM,
	type Level,
	learnLevelOf,
	type Theme,
} from '../../src/game/config/index.ts';
import { redTurns } from './hidden-rules.ts';
import { blackLineProblems, blackWalkProblems } from './line-checks.ts';

const themeId = (theme: Theme): number => {
	const row = CURRICULUM.find((r) => 'theme' in r && r.theme === theme);
	if (!row) throw new Error(`no row of theme ${theme}`);
	return row.id;
};
const puzzle = (id: number, fen: string, goal: Level['goal'], solution: string[]): Level => ({
	id,
	kind: 'puzzle',
	fen,
	goal,
	minMoves: (solution.length + 1) / 2,
	moveLimit: (solution.length + 3) / 2,
	bot: 'line',
	solution,
});
const line = (level: Level): string[] => [...blackLineProblems(level)];
const walk = (level: Level): string[] => [...blackWalkProblems(level, () => redTurns(level))];

/** The last level with free danger marks: past it the player reads attacks alone. */
const LAST_DANGER = boosterLessonAt('scan') - 1;

/** The Chariot takes the target on e6; a still black Soldier on e7 could take the Chariot back. */
const TAKE_UNDER_SOLDIER = '3k5/9/4p4/4n4/9/9/9/9/4R4/5K3 w - - 0 1';

describe('blackLineProblems: a red first capture punished by a still kind', () => {
	const punished =
		"after red's first capture e1e6, a black soldier that may not move yet can take a red chariot";
	const id = themeId('chariot.unguarded');

	it('passes a first capture that wins the round: black never gets the reply', () => {
		expect(
			line(puzzle(id, TAKE_UNDER_SOLDIER, { type: 'capture', square: 31 }, ['e1e6'])),
		).not.toContain(punished);
	});

	it('refuses the same capture when the round goes on after it', () => {
		const elsewhere = { type: 'reach', square: 80 } as const;
		expect(line(puzzle(id, TAKE_UNDER_SOLDIER, elsewhere, ['e1e6']))).toContain(punished);
	});
});

/** After c3i3 black's Cannon on i0 can take the red Cannon over the Elephant; the Chariot on i4 takes back. */
const DEFENDED = puzzle(
	LAST_DANGER,
	'9/4k4/9/9/9/8R/2C6/5K2B/9/6cnc w - - 0 1',
	{ type: 'capture', square: 89 },
	['c3i3', 'e8d8', 'i3i0'],
);
const UNDEFENDED = { ...DEFENDED, fen: '9/4k4/9/9/9/9/2C6/5K2B/9/6cnc w - - 0 1' };

describe('blackLineProblems: a key move black can take and does not', () => {
	const ignored = 'black can take the cannon red just moved and the stored reply does not';

	it('refuses it while danger marks show, since the mark and the line disagree', () => {
		expect(line(DEFENDED)).toContain(ignored);
	});

	it('passes a key move red can take back once the marks are gone: a defended piece is a fair offer', () => {
		expect(line({ ...DEFENDED, id: LAST_DANGER + 1 })).not.toContain(ignored);
		expect(line({ ...UNDEFENDED, id: LAST_DANGER + 1 })).toContain(ignored);
	});
});

/** After g8e7 the black Horse on d5 attacks the Knight; only the facing Generals keep it still. */
const PINNED_HORSE = puzzle(
	themeId('horse.legFree'),
	'3k5/4n1N2/8b/9/3n5/9/9/3KB4/9/9 w - - 0 1',
	{ type: 'capture', square: 39 },
	['g8e7', 'd9d8', 'e7d5'],
);

describe('blackWalkProblems: a black piece pinned by facing on the fastest play', () => {
	const pinned = "on red's fastest play, a black horse attacks red only the facing rule stops";

	it('refuses it before general.face, as on the stored line', () => {
		expect(walk(PINNED_HORSE)).toContain(pinned);
		expect(walk({ ...PINNED_HORSE, id: learnLevelOf('general.face') })).not.toContain(pinned);
	});
});
