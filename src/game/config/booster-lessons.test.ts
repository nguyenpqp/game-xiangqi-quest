import { describe, expect, it } from 'vitest';
import { boosterLessonAt } from './booster-lessons';
import { rowOf } from './curriculum';

// The booster lessons sit on the rows whose puzzle needs the booster; moving a row moves its lesson with it.
describe('booster lessons follow their themes', () => {
	it('keeps Hint 7, Undo 8 and Scan 45 on the current table', () => {
		expect([boosterLessonAt('hint'), boosterLessonAt('undo'), boosterLessonAt('scan')]).toEqual([
			7, 8, 45,
		]);
	});

	it('puts each lesson on a combine row of its theme', () => {
		const row = rowOf(boosterLessonAt('scan'));
		expect(row?.role === 'combine' && row.theme).toBe('horse.hidden');
	});
});
