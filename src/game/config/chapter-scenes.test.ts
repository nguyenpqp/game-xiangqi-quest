import { describe, expect, it } from 'vitest';
import { CHAPTER_SCENES, sceneOf } from './chapter-scenes';
import { CHAPTERS, SAGA_SIZE } from './chapters';

/** Hermes phones draw the board scene too: more live motion objects than this costs frames. */
const MAX_ALIVE = 30;

describe('CHAPTER_SCENES', () => {
	it('gives every chapter, in order, its own painting and some motion', () => {
		expect(CHAPTER_SCENES.map((s) => s.topic)).toEqual(CHAPTERS.map((c) => c.topic));
		expect(new Set(CHAPTER_SCENES.map((s) => s.image)).size).toBe(CHAPTERS.length);
		for (const scene of CHAPTER_SCENES) expect(scene.motions.length).toBeGreaterThan(0);
	});

	it('keeps each chapter within the live object budget of a weak phone', () => {
		const alive = CHAPTER_SCENES.map((s) =>
			s.motions.reduce((sum, m) => sum + ('count' in m ? m.count : 1), 0),
		);
		expect(Math.max(...alive)).toBeLessThanOrEqual(MAX_ALIVE);
	});

	it('lets one crossing end before the next starts, so a cross never doubles its count', () => {
		const crosses = CHAPTER_SCENES.flatMap((s) => s.motions).filter((m) => m.kind === 'cross');
		expect(crosses.length).toBeGreaterThan(0);
		expect(crosses.filter((m) => m.durationMs > m.everyMs)).toEqual([]);
	});
});

describe('sceneOf', () => {
	it('plays the welcome in the first chapter', () => {
		expect(sceneOf(0).topic).toBe('chariot');
	});

	it('changes the scene exactly at each chapter boundary', () => {
		for (const chapter of CHAPTERS) {
			expect(sceneOf(chapter.first).topic).toBe(chapter.topic);
			expect(sceneOf(chapter.last).topic).toBe(chapter.topic);
		}
		expect(sceneOf(SAGA_SIZE).topic).toBe('mate23');
	});

	it('cycles the ten scenes through the endless levels', () => {
		expect(sceneOf(SAGA_SIZE + 1).topic).toBe('chariot');
		expect(sceneOf(SAGA_SIZE + 10).topic).toBe('mate23');
		expect(sceneOf(SAGA_SIZE + 11).topic).toBe('chariot');
		expect(sceneOf(SAGA_SIZE + 23).topic).toBe('horse');
	});
});
