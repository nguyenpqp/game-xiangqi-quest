import { describe, expect, it } from 'vitest';
import { type Lesson, type Level, sagaLevels } from '../../src/game/config/index.ts';
import { jobs, lessonOf } from './plan.ts';
import { PROOFS } from './proofs.ts';

const withLesson = (lesson: Lesson): Level[] => sagaLevels.filter((l) => l.lesson === lesson);

describe('lesson proofs', () => {
	it('gives every saga job a lesson, so each stored level names what it teaches', () => {
		const saga = jobs().filter((j) => j.name.startsWith('saga-'));
		expect(saga).toHaveLength(sagaLevels.length);
		for (const level of sagaLevels)
			expect(level.lesson, `level ${level.id}`).toBe(lessonOf(level.id));
	});

	it('holds on each level of its lesson', () => {
		for (const level of sagaLevels)
			expect(PROOFS[level.lesson as Lesson](level), `level ${level.id} ${level.lesson}`).toBe(true);
	});

	// A proof that also held on its opposite would teach nothing: each of these pairs cannot both hold.
	it.each([
		['chariot.rank', 'chariot.file'],
		['chariot.file', 'chariot.rank'],
		['cannon.ownScreen', 'cannon.blackScreen'],
		['cannon.blackScreen', 'cannon.ownScreen'],
		['soldier.forward', 'soldier.sideways'],
		['soldier.sideways', 'soldier.forward'],
		['mate.trough', 'mate.cornerHorse'],
		['mate.cornerHorse', 'mate.trough'],
	] as const)('fails %s levels on the %s proof', (lesson, other) => {
		const levels = withLesson(lesson);
		expect(levels.length).toBeGreaterThan(0);
		for (const level of levels) expect(PROOFS[other](level), `level ${level.id}`).toBe(false);
	});
});
