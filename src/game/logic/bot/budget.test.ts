import { describe, expect, it, vi } from 'vitest';
import type { BotStyle } from '../../config';
import { moveKey, parseFen } from '../xiangqi';
import { levelOf, MIDDLE_GAME } from './fixtures';
import { type BotRun, chooseMoveSync, createBot } from './index';

// Counts the positions the bot creates, apart from its own `nodes` field: one per node past the root.
const created = vi.hoisted(() => ({ count: 0 }));
vi.mock('../xiangqi', async (importOriginal) => {
	const real = await importOriginal<typeof import('../xiangqi')>();
	return {
		...real,
		applyMove: (...args: Parameters<typeof real.applyMove>) => {
			created.count++;
			return real.applyMove(...args);
		},
	};
});

const start = (style: BotStyle): BotRun =>
	createBot(levelOf(style), parseFen(MIDDLE_GAME), [], { seed: 3, budget: 6_000 });

/** Steps until the move comes, and gives the move, the node count and the most positions in one step. */
function runInSlices(run: BotRun, slice: number): { move: string; nodes: number; worst: number } {
	let worst = 0;
	for (;;) {
		created.count = 0;
		const move = run.step(slice);
		worst = Math.max(worst, created.count);
		if (move) return { move: moveKey(move), nodes: run.nodes, worst };
	}
}

describe('node budget per step', () => {
	it.each(['fight', 'flee', 'line'] as const)(
		'%s: no step(500) creates more than 500 positions',
		(style) => {
			const { worst } = runInSlices(start(style), 500);
			expect(worst).toBeGreaterThan(0);
			expect(worst).toBeLessThanOrEqual(500);
		},
	);

	it.each(['fight', 'flee'] as const)('%s: the move does not depend on the step size', (style) => {
		const whole = runInSlices(start(style), Number.POSITIVE_INFINITY);
		for (const slice of [1, 37, 500]) {
			const sliced = runInSlices(start(style), slice);
			expect([sliced.move, sliced.nodes], `step(${slice})`).toEqual([whole.move, whole.nodes]);
		}
		const sync = chooseMoveSync(levelOf(style), parseFen(MIDDLE_GAME), [], {
			seed: 3,
			budget: 6_000,
		});
		expect(moveKey(sync)).toBe(whole.move);
	});

	it('fight stops at its total budget on a board too wide to finish', () => {
		const { nodes } = runInSlices(start('fight'), 500);
		expect(nodes).toBe(6_000);
	});
});
