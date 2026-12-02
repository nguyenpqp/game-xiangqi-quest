import { describe, expect, it } from 'vitest';
import { FX_TIMING } from './fx';

describe('FX_TIMING', () => {
	it('ends a capture inside 0.6 s, so the effect never outlasts the next turn', () => {
		expect(Math.max(...Object.values(FX_TIMING.capture))).toBeLessThan(600);
	});

	it('holds a win or a loss 1 to 1.5 s: long enough to see, short of the kit waiting 3 s on busy', () => {
		for (const { beatMs } of [FX_TIMING.win, FX_TIMING.loss]) {
			expect(beatMs).toBeGreaterThanOrEqual(1000);
			expect(beatMs).toBeLessThanOrEqual(1500);
		}
	});

	it('finishes the loss motion before the fail screen covers the board', () => {
		const { dimMs, shakeMs, beatMs } = FX_TIMING.loss;
		expect(Math.max(dimMs, shakeMs)).toBeLessThan(beatMs);
	});
});
