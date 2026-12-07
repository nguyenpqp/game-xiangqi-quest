import { expect, it } from 'vitest';
import { chapterOn, SAGA_SIZE } from './chapters';
import type { Level } from './level-types';
import { levelById, sagaLevels } from './levels';
import { kindsOn, meetsAt } from './piece-meetings';
import { WELCOME_LEVEL } from './welcome-level';

const KINDS = ['general', 'advisor', 'elephant', 'horse', 'chariot', 'cannon', 'soldier'] as const;

it('meets both Generals on the welcome, before any saga level shows them', () => {
	expect(meetsAt(WELCOME_LEVEL)[0]).toBe('general');
	for (const level of sagaLevels) expect(meetsAt(level)).not.toContain('general');
});

it('meets each kind no later than its chapter, pieces on the welcome board there, and only with the full intro where they coincide', () => {
	for (const kind of KINDS.filter((k) => k !== 'general')) {
		const first = chapterOn(kind).first;
		const boards = [WELCOME_LEVEL, ...sagaLevels];
		const metAt = boards.find((l) => kindsOn(l).has(kind))?.id as number;
		const owners = boards.filter((l) => meetsAt(l).includes(kind)).map((l) => l.id);
		expect({ kind, early: metAt <= first, owners }).toEqual({
			kind,
			early: true,
			owners: metAt === first ? [] : [metAt],
		});
	}
});

it('meets nothing on an endless level, where every kind is known', () => {
	for (const id of [SAGA_SIZE + 1, SAGA_SIZE + 50])
		expect(meetsAt(levelById(id) as Level)).toEqual([]);
});
