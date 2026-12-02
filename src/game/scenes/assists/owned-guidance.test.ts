import { expect, it } from 'vitest';
import {
	type Level,
	levelById,
	PICTURE_STAGE,
	pieceStage,
	sagaLevels,
	WELCOME_LEVEL,
} from '../../config';
import { boosters } from '../../persistence';
import { BASICS, ownedGuidance, WELCOME_MOVE } from './owned-guidance';

const level = (id: number) => levelById(id) as Level;

it('gives the welcome the basics and its move, so a replay of level 0 is the whole welcome again', () => {
	expect(ownedGuidance(WELCOME_LEVEL)).toEqual([BASICS, WELCOME_MOVE]);
});

it('gives each piece kind its card and Tutorial on its first level only, and level 1 no basics', () => {
	const first = level(1);
	expect(ownedGuidance(first)).toEqual(['intro.chariot', 'tutorial.chariot']);
	for (const taught of sagaLevels.filter((l) => l.teach))
		expect(ownedGuidance(taught)).toContain(`tutorial.${taught.teach}`);
	expect(ownedGuidance(level(2))).not.toContain('tutorial.chariot');
});

it('gives the Pictures card to the first smaller-picture level only, so later levels do not repeat it', () => {
	const owners = sagaLevels.filter((l) => ownedGuidance(l).includes('intro.pictures'));
	expect(owners).toHaveLength(1);
	const id = owners[0]?.id as number;
	expect(pieceStage(id)).not.toBe(PICTURE_STAGE);
	expect(pieceStage(id - 1)).toBe(PICTURE_STAGE);
});

it('gives each booster lesson to its unlock level only, so it does not open on every later level', () => {
	for (const id of ['hint', 'undo', 'scan'] as const) {
		const at = boosters.items[id]?.unlockAt as number;
		expect(ownedGuidance(level(at))).toContain(`tutorial.booster.${id}`);
		expect(ownedGuidance(level(at + 1))).not.toContain(`tutorial.booster.${id}`);
	}
});
