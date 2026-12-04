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
		expect(sceneOf(SAGA_SIZE).topic).toBe('opening');
	});

	it('varies the endless scenes so the player does not tire of one order', () => {
		const topics = Array.from({ length: 100 }, (_, i) => sceneOf(SAGA_SIZE + 1 + i).topic);
		for (let i = 1; i < topics.length; i++) expect(topics[i]).not.toBe(topics[i - 1]);
		expect(new Set(topics).size).toBe(CHAPTER_SCENES.length);
		const cycle = topics.map((_, i) => CHAPTER_SCENES[i % CHAPTER_SCENES.length]?.topic);
		expect(topics).not.toEqual(cycle);
	});

	it('shows an endless level the same scene each time it loads', () => {
		expect(sceneOf(SAGA_SIZE + 57)).toBe(sceneOf(SAGA_SIZE + 57));
	});
});
