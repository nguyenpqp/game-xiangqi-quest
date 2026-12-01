import { describe, expect, it } from 'vitest';
import { PIECE_STAGES, pieceStage } from './piece-stages';

describe('PIECE_STAGES', () => {
	it('never grows the icon or shrinks the character, so players move one way toward the real board', () => {
		for (let i = 1; i < PIECE_STAGES.length; i++) {
			const prev = PIECE_STAGES[i - 1];
			const next = PIECE_STAGES[i];
			expect(next?.iconScale).toBeLessThanOrEqual(prev?.iconScale ?? 0);
			expect(next?.iconAlpha).toBeLessThanOrEqual(prev?.iconAlpha ?? 0);
			expect(next?.charScale).toBeGreaterThanOrEqual(prev?.charScale ?? Infinity);
		}
	});

	it('changes the look one level after each boss milestone', () => {
		expect(PIECE_STAGES.map((s) => s.fromLevel)).toEqual([1, 11, 21, 31, 41]);
		expect(pieceStage(10).fromLevel).toBe(1);
		expect(pieceStage(11).fromLevel).toBe(11);
		expect(pieceStage(40).fromLevel).toBe(31);
	});

	it('keeps the endless tail on the traditional pieces', () => {
		expect(pieceStage(61)).toBe(PIECE_STAGES.at(-1));
		expect(pieceStage(500)).toBe(PIECE_STAGES.at(-1));
	});
});
