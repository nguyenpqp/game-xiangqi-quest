import { describe, expect, it } from 'vitest';
import { DANGER_TIP_HOLD_MS, TIP_HOLD_MS } from './tip-hold';
import { TipQueue } from './tip-queue';

type Tip = { key: string; piece?: string };

// A tip that flashes by unread, or the same tip piled up behind itself, teaches nothing.
describe('tips on screen', () => {
	const lastMove = { key: 'assist.cantGo.rook' } as const;
	const offTrack = { key: 'assist.cantGo.horse' } as const;
	const notYours = { key: 'assist.notYours' } as const;

	it('show one at a time, each for the hold time, with no tip twice in the queue', () => {
		const tips = new TipQueue<Tip>();
		tips.say(lastMove);
		tips.say(offTrack);
		tips.say(offTrack);
		tips.say(lastMove);
		expect(tips.tick(TIP_HOLD_MS - 1)).toBe(false);
		expect(tips.current).toEqual(lastMove);
		expect(tips.tick(1)).toBe(true);
		expect(tips.current).toEqual(offTrack);
		tips.tick(TIP_HOLD_MS);
		expect(tips.current).toBeNull();
	});

	it('answer a tap at once and keep the waiting tips', () => {
		const tips = new TipQueue<Tip>();
		tips.say(lastMove);
		tips.say(offTrack);
		tips.say(notYours, true);
		expect(tips.current).toEqual(notYours);
		tips.tick(TIP_HOLD_MS);
		expect(tips.current).toEqual(offTrack);
	});

	it('keep a repeated tap tip up for a full hold again', () => {
		const tips = new TipQueue<Tip>();
		tips.say(notYours, true);
		tips.tick(TIP_HOLD_MS - 1);
		tips.say(notYours, true);
		tips.tick(TIP_HOLD_MS - 1);
		expect(tips.current).toEqual(notYours);
	});

	it('hold a danger tip for the long hold, and the calm tip behind it for the short one', () => {
		const tips = new TipQueue<Tip>();
		tips.say({ key: 'assist.lastMove' });
		tips.say(notYours);
		expect(tips.tick(DANGER_TIP_HOLD_MS - 1)).toBe(false);
		expect(tips.current).toEqual({ key: 'assist.lastMove' });
		expect(tips.tick(1)).toBe(true);
		expect(tips.tick(TIP_HOLD_MS - 1)).toBe(false);
		expect(tips.tick(1)).toBe(true);
		expect(tips.current).toBeNull();
	});

	it('tell two lost pieces apart', () => {
		const tips = new TipQueue<Tip>();
		tips.say({ key: 'assist.pieceLost', piece: 'horse' });
		tips.say({ key: 'assist.pieceLost', piece: 'cannon' });
		tips.tick(DANGER_TIP_HOLD_MS);
		expect(tips.current).toEqual({ key: 'assist.pieceLost', piece: 'cannon' });
	});
});
