import { expect, it } from 'vitest';
import { lineCentre } from './standing-line';

// The map's top scroll: the star count ends at x -54, so the Boss line may start at -38 (16 px of air) and must
// end by 202. Before, a long Vietnamese line centred at 75 began 2 px from the stars.
const LEFT = -38;
const RIGHT = 202;
const CENTRE = 75;

it('keeps a line that fits centred where it always was', () => {
	expect(lineCentre(200, CENTRE, LEFT, RIGHT)).toBe(CENTRE);
});

it('moves a long line right so it starts no closer to the stars than the gap', () => {
	const width = 240;
	const x = lineCentre(width, CENTRE, LEFT, RIGHT);
	expect(x - width / 2).toBe(LEFT);
	expect(x + width / 2).toBeLessThanOrEqual(RIGHT);
});

it('keeps a line inside the right edge when there is room to spare on the left', () => {
	const x = lineCentre(260, CENTRE, -100, RIGHT);
	expect(x + 260 / 2).toBe(RIGHT);
});
