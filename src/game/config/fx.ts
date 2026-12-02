import type { Kind } from '../logic/xiangqi';

/** Lengths in ms of the board's ink-and-paper effects; under reduced motion the win and loss beats are skipped. */
export const FX_TIMING = {
	/** The impact holds `hitStopMs`, then the captured piece arcs away and the board shakes. */
	capture: { hitStopMs: 60, splashMs: 420, flyMs: 480, shakeMs: 140, finalShakeMs: 220 },
	/** The seal waits `sealDelayMs`, then drops `sealDropMs` and stamps with a `sealShakeMs` shake; the result shows at `beatMs`. */
	win: { sealDelayMs: 300, sealDropMs: 220, sealShakeMs: 160, beatMs: 1300 },
	loss: { dimMs: 400, shakeMs: 560, beatMs: 1100 },
} as const;

/**
 * How hard a capture lands, as the camera's shake intensity by the captured kind: a bigger piece hits harder.
 * The capture that wins the level shakes with `finalShake`.
 */
export const CAPTURE_SHAKE: Readonly<Record<Kind, number>> = {
	chariot: 0.009,
	cannon: 0.007,
	horse: 0.007,
	advisor: 0.005,
	elephant: 0.005,
	soldier: 0.005,
	general: 0.005,
};
export const FINAL_SHAKE = 0.012;

/**
 * The feel of a touch. A press shrinks to `scale` (a map stone squashes to `squash`); a release overshoots to `over`
 * and settles back. Under reduced motion nothing scales or shakes.
 */
export const TOUCH_FX = {
	press: { downMs: 60, overMs: 80, settleMs: 90, scale: 0.92, over: 1.06 },
	squash: { x: 1.08, y: 0.86, overX: 0.97, overY: 1.06 },
	/** Design px a finger travels before a press is a drag and its feedback lets go. */
	dragSlop: 10,
	piece: {
		slideMs: 220,
		lift: 1.1,
		liftMs: 140,
		dropMs: 100,
		land: 1.08,
		landMs: 140,
		/** A capturing piece lands flattened to this, held through the hit-stop. */
		hit: { x: 1.2, y: 0.82 },
	},
	dots: { popMs: 160, staggerMs: 20 },
	ripple: { ms: 320 },
	shake: { ms: 200, px: 6, swings: 3 },
	/** A tap that opens a level waits this long, so the stone's bounce reads before the board covers it. */
	leaveMs: 170,
} as const;
