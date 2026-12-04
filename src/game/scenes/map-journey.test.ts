import { expect, it } from 'vitest';
import { SAGA_SIZE } from '../config';
import { cutsceneSeenId, markerNode, openingFocus, planJourney, WELCOME_SEEN } from './map-journey';
import { ENDLESS_NODE, WELCOME_NODE } from './map-layout';

const none = () => false;
const seen12 = (id: string) => id === cutsceneSeenId(12);

it('walks only when a level opened since the map last showed, never on the first showing', () => {
	expect(planJourney(null, 5, none).walkFrom).toBeNull();
	expect(planJourney(5, 5, none).walkFrom).toBeNull();
	expect(planJourney(5, 6, none).walkFrom).toBe(5);
	// The player took Next on the result twice: the marker walks only the last gap.
	expect(planJourney(5, 8, none).walkFrom).toBe(7);
});

it('walks onto the Endless node once the last saga level is cleared, and no further along the endless tail', () => {
	expect(planJourney(SAGA_SIZE, ENDLESS_NODE, none).walkFrom).toBe(SAGA_SIZE);
	expect(planJourney(ENDLESS_NODE, ENDLESS_NODE + 1, none).walkFrom).toBeNull();
});

it('plays the boss scene once per boss, only while that boss is the level just cleared', () => {
	expect(planJourney(12, 13, none).cutscene).toBe(12);
	// A fresh session still owes the scene the player has not seen.
	expect(planJourney(null, 13, none).cutscene).toBe(12);
	expect(planJourney(12, 13, seen12).cutscene).toBeNull();
	// Past the level after the boss, the next piece is no news any more.
	expect(planJourney(13, 14, none).cutscene).toBeNull();
	expect(planJourney(11, 12, none).cutscene).toBeNull();
	// A new player has cleared nothing, though 0 is a multiple of 12.
	expect(planJourney(null, 1, none).cutscene).toBeNull();
	// Bosses close chapters of 8 to 14 levels, not every twelfth level.
	expect(planJourney(50, 51, none).cutscene).toBe(50);
	expect(planJourney(48, 49, none).cutscene).toBeNull();
	// The Mates boss opens the Opening, the first chapter of a whole game.
	expect(planJourney(112, 113, none).cutscene).toBe(112);
	expect(planJourney(122, 123, none).cutscene).toBe(122);
	// After the last saga level the endless tail teaches nothing new.
	expect(planJourney(SAGA_SIZE, ENDLESS_NODE, none).cutscene).toBeNull();
});

it('starts a new player on the welcome node, and leaves it once the welcome or any level is cleared', () => {
	expect(markerNode(1, none)).toBe(WELCOME_NODE);
	expect(markerNode(1, (id) => id === WELCOME_SEEN)).toBe(1);
	// A player from before the welcome existed stays where the saga left them.
	expect(markerNode(7, none)).toBe(7);
	expect(markerNode(ENDLESS_NODE + 5, none)).toBe(ENDLESS_NODE);
});

it('opens on the level Next starts, so a replay of an older level does not flash the highest node first', () => {
	const still = { cutscene: null, walkFrom: null };
	expect(openingFocus(still, 20, 6)).toBe(6);
	expect(openingFocus(still, 20, null)).toBe(20);
	expect(openingFocus({ cutscene: null, walkFrom: 19 }, 20, 20)).toBe(19);
	expect(openingFocus(still, ENDLESS_NODE, ENDLESS_NODE + 40)).toBe(ENDLESS_NODE);
});
