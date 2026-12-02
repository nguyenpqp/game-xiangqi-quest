import { describe, expect, test } from 'vitest';
import { CHAPTERS, chapterOf, chapterOn } from './chapters';
import { isLearned, learnChapterOf, learnLevelOf, RULES } from './rules';

describe('the rule registry behind the Rulebook', () => {
	test('each rule appears once, so the Rulebook never lists one twice', () => {
		const ids = RULES.map((r) => r.id);
		expect(new Set(ids).size).toBe(ids.length);
	});

	test('every chapter teaches at least one rule, so no chapter shows an empty page', () => {
		const empty = CHAPTERS.filter((c) => !RULES.some((r) => r.topic === c.topic));
		expect(empty.map((c) => c.topic)).toEqual([]);
	});

	test("a rule's learn level comes no later than its chapter's Boss, which uses every rule of the chapter", () => {
		const late = RULES.filter((r) => {
			const level = learnLevelOf(r.id);
			return level !== null && (level < 1 || level > chapterOn(r.topic).last);
		});
		expect(late.map((r) => r.id)).toEqual([]);
	});

	test('a locked rule names the chapter that holds its learn level, so the player knows where to go', () => {
		const wrong = RULES.filter((r) => {
			const level = learnLevelOf(r.id);
			return learnChapterOf(r) !== (level === null ? chapterOn(r.topic) : chapterOf(level));
		});
		expect(wrong.map((r) => r.id)).toEqual([]);
	});
});

describe('a rule is learned by clearing the level that teaches it', () => {
	test('clearing its learn level learns it; clearing every other level does not', () => {
		const level = learnLevelOf('horse.leg') as number;
		expect(isLearned('horse.leg', (id) => id === level)).toBe(true);
		expect(isLearned('horse.leg', (id) => id !== level)).toBe(false);
	});

	test('a rule no level teaches yet stays locked even after the whole saga', () => {
		const untaught = RULES.filter((r) => learnLevelOf(r.id) === null);
		expect(untaught.length).toBeGreaterThan(0);
		expect(untaught.filter((r) => isLearned(r.id, () => true))).toEqual([]);
	});
});
