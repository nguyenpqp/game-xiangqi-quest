import { describe, expect, it } from 'vitest';
import { CURRICULUM, RULES } from './curriculum';
import { ideaAt, isIdea, isShowRow } from './ideas';

describe('ideas', () => {
	// The Rulebook counts the rules of the game; an idea refuses no move, so it never counts as one.
	it('keeps the 24 rules of the game apart from the Opening ideas', () => {
		expect(RULES.filter((r) => !isIdea(r.id))).toHaveLength(24);
		expect(RULES.filter((r) => isIdea(r.id)).every((r) => r.topic === 'opening')).toBe(true);
	});

	// The idea card shows once per idea, on its learn row and on no practice or review.
	it('names an idea only on its learn row', () => {
		const ideas = CURRICULUM.map((r) => [r.id, ideaAt(r.id)]).filter(([, idea]) => idea);
		expect(ideas).toEqual([
			[113, 'open.cannon'],
			[115, 'open.horse'],
			[117, 'open.chariot'],
			[119, 'open.guard'],
		]);
	});

	// Guard the middle is met in check, so its goal pins the piece down; the quiet ideas need the guide.
	it('guides the quiet learn rows from the first try, and no other row', () => {
		expect(CURRICULUM.filter((r) => isShowRow(r.id)).map((r) => r.id)).toEqual([113, 115, 117]);
	});
});
