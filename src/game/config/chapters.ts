import { CURRICULUM, rowOf, type Topic } from './curriculum';

export type { Topic } from './curriculum';

/** Saga levels `first..last`; the last one is the chapter's boss. */
export interface Chapter {
	readonly topic: Topic;
	readonly first: number;
	readonly last: number;
}

export const CHAPTERS: readonly Chapter[] = [...new Set(CURRICULUM.map((r) => r.topic))].map(
	(topic) => {
		const ids = CURRICULUM.filter((r) => r.topic === topic).map((r) => r.id);
		return { topic, first: Math.min(...ids), last: Math.max(...ids) };
	},
);

export const SAGA_SIZE = (CHAPTERS.at(-1) as Chapter).last;

export const chapterOf = (id: number): Chapter | undefined =>
	CHAPTERS.find((c) => c.first <= id && id <= c.last);

export const chapterOn = (topic: Topic): Chapter =>
	CHAPTERS.find((c) => c.topic === topic) as Chapter;

export const isBoss = (id: number): boolean => rowOf(id)?.role === 'boss';
