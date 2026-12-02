/** Lengths in ms of the board's ink-and-paper effects; under reduced motion the win and loss beats are skipped. */
export const FX_TIMING = {
	capture: { splashMs: 420, flyMs: 480, shakeMs: 140 },
	win: { beatMs: 1300 },
	loss: { dimMs: 400, shakeMs: 560, beatMs: 1100 },
} as const;
