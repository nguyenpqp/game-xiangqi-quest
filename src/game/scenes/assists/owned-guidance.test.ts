import { expect, it } from 'vitest';
import {
	kindsOn,
	type Level,
	levelById,
	PICTURE_STAGE,
	pieceStage,
	REPEAT_FROM,
	sagaLevels,
	WELCOME_LEVEL,
} from '../../config';
import { boosters } from '../../persistence';
import { BASICS, ownedGuidance, WELCOME_MOVE } from './owned-guidance';

const level = (id: number) => levelById(id) as Level;
const KINDS = ['general', 'advisor', 'elephant', 'horse', 'chariot', 'cannon', 'soldier'];

it('gives the welcome the Generals, the basics and its move, so a replay of level 0 is the whole welcome again', () => {
	expect(ownedGuidance(WELCOME_LEVEL)).toEqual(
		expect.arrayContaining(['meet.general', BASICS, WELCOME_MOVE]),
	);
	expect(ownedGuidance(WELCOME_LEVEL)[0]).toBe('meet.general');
});

it('introduces every kind on a saga board at or before that level, so no piece shows unexplained', () => {
	const introduced = new Set<string>();
	for (const owner of [WELCOME_LEVEL, ...sagaLevels]) {
		const ids = ownedGuidance(owner);
		for (const id of ids) introduced.add(id.replace(/^(meet|intro)\./, ''));
		for (const kind of KINDS)
			expect(ids.includes(`meet.${kind}`) && ids.includes(`intro.${kind}`)).toBe(false);
		if (owner === WELCOME_LEVEL) continue;
		for (const kind of kindsOn(owner))
			expect({ level: owner.id, met: introduced.has(kind) }).toEqual({
				level: owner.id,
				met: true,
			});
	}
});

it('gives each piece kind its card and Tutorial on its first level only, and level 1 no basics', () => {
	const first = level(1);
	expect(ownedGuidance(first)).toEqual(
		expect.arrayContaining(['intro.chariot', 'tutorial.chariot']),
	);
	expect(ownedGuidance(first)).not.toContain(BASICS);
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

const owners = (id: string) =>
	sagaLevels.filter((l) => ownedGuidance(l).includes(id)).map((l) => l.id);

// A replay of a play-out's first level must show the card of its one new thing again (the ledger names it).
it('gives each round card and the repeat card to the first saga level that needs it only', () => {
	expect(owners('intro.endgame')).toEqual([sagaLevels.find((l) => l.kind === 'endgame')?.id]);
	expect(owners('intro.match')).toEqual([sagaLevels.find((l) => l.kind === 'match')?.id]);
	expect(owners('intro.repeat')).toEqual([REPEAT_FROM]);
});
