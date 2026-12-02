import { describe, expect, it } from 'vitest';
import { DANGER_TIP_HOLD_MS, holdMs, isDangerTip, TIP_HOLD_MS } from './tip-hold';

// A tip that flashes by unread teaches nothing, and a warning is the one a beginner must not miss.
describe('how long a tip stays up', () => {
	const danger = [
		'assist.pieceLost',
		'assist.checkTip',
		'assist.checkLocked',
		'assist.cantWin',
		'assist.lastMove',
		'assist.offTrack',
	];
	const calm = ['assist.notYours', 'assist.cantGo.rook', 'assist.cantGo.horse', 'assist.firstMove'];

	it('gives a danger tip enough time to read, well beyond the calm hold', () => {
		expect(DANGER_TIP_HOLD_MS).toBeGreaterThanOrEqual(2 * TIP_HOLD_MS);
		for (const key of danger) {
			expect(isDangerTip({ key })).toBe(true);
			expect(holdMs({ key })).toBe(DANGER_TIP_HOLD_MS);
		}
	});

	it('keeps the calm hold for a tip that only answers a tap', () => {
		for (const key of calm) {
			expect(isDangerTip({ key })).toBe(false);
			expect(holdMs({ key })).toBe(TIP_HOLD_MS);
		}
	});
});
