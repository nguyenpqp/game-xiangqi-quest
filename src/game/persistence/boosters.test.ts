import { describe, expect, it } from 'vitest';
import { movesRange, rowOf } from '../config';
import { boosters } from './boosters';

// A new booster and a hard level together are too much at once; the booster also needs a first move that can fail.
describe('where a booster unlocks', () => {
	it('unlocks each booster on a combine level of two moves or more', () => {
		for (const [id, item] of Object.entries(boosters.items)) {
			const row = rowOf(item.unlockAt as number);
			expect([row?.role, row && movesRange(row)[0] >= 2], `${id}`).toEqual(['combine', true]);
		}
	});
});
