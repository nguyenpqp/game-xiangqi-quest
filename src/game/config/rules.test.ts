import { describe, expect, test } from 'vitest';
import { CHAPTERS } from './chapters';
import { isLearned, learnLevelOf, RULES } from './rules';

describe('the rule registry behind the Rulebook', () => {
	test('each rule appears once, so the Rulebook never lists one twice', () => {
		const ids = RULES.map((r) => r.id);
		expect(new Set(ids).size).toBe(ids.length);
	});

	// The Rulebook leaves out a chapter with no rule, so only A whole game, which plays the rules out, may have none.
	test('every chapter but A whole game teaches at least one rule', () => {
		const empty = CHAPTERS.filter((c) => !RULES.some((r) => r.topic === c.topic));
		expect(empty.map((c) => c.topic)).toEqual(['game']);
	});

	// The Rulebook pages follow the map: a player meets each rule on the page after the ones already learned.
	test('lists the rules in the order the saga teaches them, the Soldier second', () => {
		const levels = RULES.map((r) => learnLevelOf(r.id));
		expect(levels).toEqual([...levels].sort((a, b) => a - b));
		expect(CHAPTERS.map((c) => c.topic).slice(0, 3)).toEqual(['chariot', 'soldier', 'cannon']);
	});
});

describe('a rule is learned by clearing the level that teaches it', () => {
	test('clearing its learn level learns it; clearing every other level does not', () => {
		const level = learnLevelOf('horse.leg');
		expect(isLearned('horse.leg', (id) => id === level)).toBe(true);
		expect(isLearned('horse.leg', (id) => id !== level)).toBe(false);
	});
});
