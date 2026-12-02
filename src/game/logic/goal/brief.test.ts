import { setLangOverride } from '@zp/nibble/library/i18n';
import { afterEach, describe, expect, it } from 'vitest';
import type { Goal } from '../../config';
import { parseFen, parseMoveKey } from '../xiangqi';
import { goalBrief, goalSquares } from './index';

afterEach(() => setLangOverride(undefined));

const sq = (iccs: string): number => parseMoveKey(`${iccs}${iccs}`).from;
/** Black General d9, black Horse c2, black Cannon h7; red Chariot a0, red General e0. */
const position = parseFen('3k5/9/7c1/9/9/9/9/2n6/9/R3K4 w - - 0 1');
const goals: Record<Goal['type'], Goal> = {
	capture: { type: 'capture', square: sq('c2') },
	reach: { type: 'reach', square: sq('c5') },
	check: { type: 'check' },
	mate: { type: 'mate' },
	captureAll: { type: 'captureAll' },
};

describe('goalBrief: the card tells the player what to do before play starts', () => {
	it('names the black piece to capture and counts the moves', () => {
		setLangOverride('en');
		expect(goalBrief(goals.capture, 2, position)).toBe('Capture the black Horse in 2 moves');
		expect(goalBrief(goals.mate, 1, position)).toBe('Checkmate the black General in 1 move');
		setLangOverride('vi');
		expect(goalBrief(goals.capture, 2, position)).toBe('Ăn quân Mã đen trong 2 nước');
		expect(goalBrief(goals.reach, 3, position)).toBe(
			'Đưa một quân đến điểm được đánh dấu trong 3 nước',
		);
	});
});

describe('goalSquares: the flags of the card stand where the goal is', () => {
	it('capture and reach point at their square', () => {
		expect(goalSquares(goals.capture, position)).toEqual([sq('c2')]);
		expect(goalSquares(goals.reach, position)).toEqual([sq('c5')]);
	});

	it('check and mate point at the black General, not at red pieces', () => {
		expect(goalSquares(goals.check, position)).toEqual([sq('d9')]);
		expect(goalSquares(goals.mate, position)).toEqual([sq('d9')]);
	});

	it('capture all points at every black piece but the General, which it never has to take', () => {
		expect(goalSquares(goals.captureAll, position).sort()).toEqual([sq('h7'), sq('c2')].sort());
	});
});
