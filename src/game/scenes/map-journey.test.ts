import { expect, it } from 'vitest';
import { cutsceneSeenId, lessonAfter, markerNode, planJourney, WELCOME_SEEN } from './map-journey';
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

it('walks onto the Endless node once level 60 is cleared, and no further along the endless tail', () => {
	expect(planJourney(60, ENDLESS_NODE, none).walkFrom).toBe(60);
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
	// After level 60 the endless tail teaches nothing new.
	expect(planJourney(60, ENDLESS_NODE, none).cutscene).toBeNull();
});

it('shows the piece the next stage teaches, and the mate stage lines after levels 40 and 50', () => {
	expect(lessonAfter(10)).toEqual({ kinds: ['cannon'], line: null });
	expect(lessonAfter(20)).toEqual({ kinds: ['horse'], line: null });
	expect(lessonAfter(30).kinds).toEqual(['soldier', 'elephant', 'advisor', 'general']);
	expect(lessonAfter(40)).toEqual({ kinds: [], line: 'cutscene.mate1' });
	expect(lessonAfter(50)).toEqual({ kinds: [], line: 'cutscene.mate23' });
});

it('starts a new player on the welcome node, and leaves it once the welcome or any level is cleared', () => {
	expect(markerNode(1, none)).toBe(WELCOME_NODE);
	expect(markerNode(1, (id) => id === WELCOME_SEEN)).toBe(1);
	// A player from before the welcome existed stays where the saga left them.
	expect(markerNode(7, none)).toBe(7);
	expect(markerNode(ENDLESS_NODE + 5, none)).toBe(ENDLESS_NODE);
});
