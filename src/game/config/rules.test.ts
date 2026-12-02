import { describe, expect, test } from 'vitest';
import { CHAPTERS } from './chapters';
import { isLearned, learnLevelOf, RULES } from './rules';

describe('the rule registry behind the Rulebook', () => {
	test('each rule appears once, so the Rulebook never lists one twice', () => {
		const ids = RULES.map((r) => r.id);
		expect(new Set(ids).size).toBe(ids.length);
	});

	test('every chapter teaches at least one rule, so no chapter shows an empty page', () => {
		const empty = CHAPTERS.filter((c) => !RULES.some((r) => r.topic === c.topic));
		expect(empty.map((c) => c.topic)).toEqual([]);
	});
});

describe('a rule is learned by clearing the level that teaches it', () => {
	test('clearing its learn level learns it; clearing every other level does not', () => {
		const level = learnLevelOf('horse.leg');
		expect(isLearned('horse.leg', (id) => id === level)).toBe(true);
		expect(isLearned('horse.leg', (id) => id !== level)).toBe(false);
	});
});
