import { describe, expect, it } from 'vitest';
import { moveKey, parseFen } from '../xiangqi';
import { levelOf, MIDDLE_GAME } from './fixtures';
import { stepFor } from './frame';
import { chooseMoveSync, createBot } from './index';

const start = () => createBot(levelOf('fight'), parseFen(MIDDLE_GAME), [], { seed: 3 });

describe('stepFor', () => {
	// A frame that never yields freezes the game; one that does too little makes the boss slow.
	it('stops once the time is up, then goes on in the next frame', () => {
		const run = start();
		let clock = 0;
		const tick = () => clock++;
		expect(stepFor(run, 6, tick)).toBeNull();
		expect(clock).toBe(7);
		const after = run.nodes;
		expect(after).toBeGreaterThan(0);
		stepFor(run, 6, tick);
		expect(run.nodes).toBeGreaterThan(after);
	});

	it('picks the same move as one long run, whatever the clock does', () => {
		const run = start();
		let move = null;
		let clock = 0;
		while (!move) move = stepFor(run, 6, () => (clock += Math.random() * 4));
		const sync = chooseMoveSync(levelOf('fight'), parseFen(MIDDLE_GAME), [], { seed: 3 });
		expect(moveKey(move)).toBe(moveKey(sync));
	});
});
