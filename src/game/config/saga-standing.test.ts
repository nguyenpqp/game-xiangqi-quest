import { describe, expect, it } from 'vitest';
import { CHAPTERS, type Chapter, SAGA_SIZE } from './chapters';
import { SAGA_STARS, sagaStanding } from './saga-standing';

const three = () => 3;

describe('sagaStanding: what the map top scroll tells the player', () => {
	it('starts a new player in chapter 1 with no stars and every level before the boss ahead', () => {
		const chariot = CHAPTERS[0] as Chapter;
		expect(sagaStanding(1, three)).toEqual({ chapter: 0, stars: 0, toBoss: chariot.last - 1 });
	});

	it('counts 0 levels to go when the boss is the next level, and moves on after it', () => {
		const cannon = CHAPTERS[1] as Chapter;
		expect(sagaStanding(cannon.last, three).toBoss).toBe(0);
		expect(sagaStanding(cannon.last, three).chapter).toBe(1);
		expect(sagaStanding(cannon.last + 1, three).chapter).toBe(2);
	});

	it('adds the stars of cleared levels only, so a level not yet won never counts', () => {
		const won: Record<number, number> = { 1: 3, 2: 1, 3: 2 };
		expect(sagaStanding(4, (id) => won[id] ?? 0).stars).toBe(6);
		expect(sagaStanding(2, (id) => won[id] ?? 0).stars).toBe(3);
	});

	it('shows no chapter or boss in Endless and caps the stars at the saga total', () => {
		const endless = sagaStanding(SAGA_SIZE + 5, three);
		expect(endless).toEqual({ chapter: null, stars: SAGA_STARS, toBoss: null });
	});
});
