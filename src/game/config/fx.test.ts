import { describe, expect, it } from 'vitest';
import { CAPTURE_SHAKE, FINAL_SHAKE, FX_TIMING, TOUCH_FX } from './fx';

describe('FX_TIMING', () => {
	const { capture, win } = FX_TIMING;

	it('ends a capture inside 0.7 s, so its motion is over by the time the next move lands', () => {
		const ends = [
			capture.splashMs,
			capture.hitStopMs + capture.flyMs,
			capture.hitStopMs + capture.finalShakeMs,
		];
		expect(Math.max(...ends)).toBeLessThanOrEqual(700);
	});

	it('settles the capturing piece before a recapture could slide onto it', () => {
		// The bot may answer on the next frame, and its slide must not take a sprite that is still squashed.
		expect(capture.hitStopMs + TOUCH_FX.piece.landMs).toBeLessThan(TOUCH_FX.piece.slideMs);
	});

	it('stamps the win seal after the winning capture stops shaking, since Phaser drops a second shake', () => {
		expect(win.sealDelayMs + win.sealDropMs).toBeGreaterThan(
			capture.hitStopMs + capture.finalShakeMs,
		);
	});

	it('shows the stamped seal at least 0.5 s before the result covers it', () => {
		expect(win.beatMs - (win.sealDelayMs + win.sealDropMs)).toBeGreaterThanOrEqual(500);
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

describe('CAPTURE_SHAKE', () => {
	it('lands harder the more the captured piece is worth: Chariot, then Cannon and Horse, then the rest', () => {
		const { chariot, cannon, horse, advisor, elephant, soldier } = CAPTURE_SHAKE;
		expect(chariot).toBeGreaterThan(cannon);
		expect(cannon).toBe(horse);
		for (const small of [advisor, elephant, soldier]) expect(horse).toBeGreaterThan(small);
	});

	it('gives the capture that wins the level the biggest beat', () => {
		expect(FINAL_SHAKE).toBeGreaterThan(Math.max(...Object.values(CAPTURE_SHAKE)));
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
