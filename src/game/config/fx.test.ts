import { describe, expect, it } from 'vitest';
import { FX_TIMING, TOUCH_FX } from './fx';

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

describe('TOUCH_FX', () => {
	const { press, squash, piece, shake } = TOUCH_FX;

	it('answers a press inside 80 ms, so the finger feels the button at once', () => {
		expect(press.downMs).toBeLessThanOrEqual(80);
	});

	it('settles a release in 120 to 200 ms: a visible bounce that is over before the next tap', () => {
		const release = press.overMs + press.settleMs;
		expect(release).toBeGreaterThanOrEqual(120);
		expect(release).toBeLessThanOrEqual(200);
	});

	it('shrinks on a press and overshoots on a release, so a release reads as a bounce', () => {
		expect(press.scale).toBeLessThan(1);
		expect(press.over).toBeGreaterThan(1);
		expect(squash.y).toBeLessThan(1);
		expect(squash.overY).toBeGreaterThan(1);
	});

	it('opens a level only after the stone has settled, and still inside 0.2 s', () => {
		expect(TOUCH_FX.leaveMs).toBeGreaterThanOrEqual(press.overMs + press.settleMs);
		expect(TOUCH_FX.leaveMs).toBeLessThanOrEqual(200);
	});

	it('ends a refused-piece shake before a slide could take that piece', () => {
		expect(shake.ms).toBeLessThan(piece.slideMs);
	});

	it('lands and lifts a piece without outlasting its slide', () => {
		expect(Math.max(piece.liftMs, piece.dropMs, piece.landMs)).toBeLessThan(piece.slideMs);
	});
});
