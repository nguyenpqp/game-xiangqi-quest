import { expect, it } from 'vitest';
import { cutsceneSeenId, markerNode, openingFocus, planJourney, WELCOME_SEEN } from './map-journey';
import { ENDLESS_NODE, WELCOME_NODE } from './map-layout';

const none = () => false;
const seen10 = (id: string) => id === cutsceneSeenId(10);

it('walks only when a level opened since the map last showed, never on the first showing', () => {
	expect(planJourney(null, 5, none).walkFrom).toBeNull();
	expect(planJourney(5, 5, none).walkFrom).toBeNull();
	expect(planJourney(5, 6, none).walkFrom).toBe(5);
	// The player took Next on the result twice: the marker walks only the last gap.
	expect(planJourney(5, 8, none).walkFrom).toBe(7);
});

it('walks onto the Endless node once level 100 is cleared, and no further along the endless tail', () => {
	expect(planJourney(100, ENDLESS_NODE, none).walkFrom).toBe(100);
	expect(planJourney(ENDLESS_NODE, ENDLESS_NODE + 1, none).walkFrom).toBeNull();
});

it('plays the boss scene once per boss, only while that boss is the level just cleared', () => {
	expect(planJourney(10, 11, none).cutscene).toBe(10);
	// A fresh session still owes the scene the player has not seen.
	expect(planJourney(null, 11, none).cutscene).toBe(10);
	expect(planJourney(10, 11, seen10).cutscene).toBeNull();
	// Past the level after the boss, the next piece is no news any more.
	expect(planJourney(11, 12, none).cutscene).toBeNull();
	expect(planJourney(9, 10, none).cutscene).toBeNull();
	// A new player has cleared nothing, though 0 is a multiple of 10.
	expect(planJourney(null, 1, none).cutscene).toBeNull();
	// Bosses close chapters of 8 to 12 levels, not every tenth level.
	expect(planJourney(22, 23, none).cutscene).toBe(22);
	expect(planJourney(20, 21, none).cutscene).toBeNull();
	// After level 100 the endless tail teaches nothing new.
	expect(planJourney(100, ENDLESS_NODE, none).cutscene).toBeNull();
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
