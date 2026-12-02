import type { Kind } from '../logic/xiangqi';

/** What a chapter teaches: a piece kind, giving check, mate in 1, or mate in 2 to 3. */
export type Topic = Kind | 'check' | 'mate1' | 'mate23';

/** Saga levels `first..last`; the last one is the chapter's boss. */
export interface Chapter {
	readonly topic: Topic;
	readonly first: number;
	readonly last: number;
}

const LENGTHS: readonly [Topic, number][] = [
	['chariot', 10],
	['cannon', 12],
	['horse', 12],
	['soldier', 8],
	['elephant', 8],
	['advisor', 8],
	['general', 8],
	['check', 10],
	['mate1', 12],
	['mate23', 12],
];

export const CHAPTERS: readonly Chapter[] = LENGTHS.reduce<Chapter[]>((list, [topic, length]) => {
	const first = (list.at(-1)?.last ?? 0) + 1;
	list.push({ topic, first, last: first + length - 1 });
	return list;
}, []);

export const SAGA_SIZE = (CHAPTERS.at(-1) as Chapter).last;

export const chapterOf = (id: number): Chapter | undefined =>
	CHAPTERS.find((c) => c.first <= id && id <= c.last);

export const chapterOn = (topic: Topic): Chapter =>
	CHAPTERS.find((c) => c.topic === topic) as Chapter;

export const isBoss = (id: number): boolean => CHAPTERS.some((c) => c.last === id);
