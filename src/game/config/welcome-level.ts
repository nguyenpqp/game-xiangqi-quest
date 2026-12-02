import type { Level } from './level-types';

/**
 * Level 0, the welcome: the basics lesson, then one move that wins. The red Chariot takes the black Horse that nothing
 * guards. It sits outside the saga, so the kit's Progress and the saga's chapters never count it.
 */
export const WELCOME_LEVEL: Level = {
	id: 0,
	kind: 'puzzle',
	fen: '3k5/9/9/9/n8/9/9/9/9/R3K4 w - - 0 1',
	goal: { type: 'capture', square: 36 },
	moveLimit: 3,
	minMoves: 1,
	bot: 'line',
	solution: ['a0a5'],
	focus: { files: [0, 4], ranks: [4, 9] },
	lesson: 'basics',
};

export const isWelcome = (id: number): boolean => id === WELCOME_LEVEL.id;

/**
 * The welcome's Console mode. The welcome is a score round, and a mode whose last round was a score round reads its
 * Progress as empty: in its own mode, the saga's Progress stays readable after it.
 */
export const WELCOME_MODE = 'welcome';
