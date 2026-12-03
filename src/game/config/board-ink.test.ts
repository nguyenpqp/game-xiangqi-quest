import { describe, expect, it } from 'vitest';
import { BOARD_INK } from './board-ink';
import { CHAPTER_SCENES } from './chapter-scenes';

/** The blank paper in the middle of every chapter painting, where the board sits. */
const PAINTING_PAPER = 0xf3e3c6;
/** WCAG's floor for large text: the river characters are about 44 design px. */
const LARGE_TEXT_CONTRAST = 3;

/** The kit's `mixColor` does the same, but its module needs a browser. */
function mix(a: number, b: number, t: number): number {
	let out = 0;
	for (const shift of [16, 8, 0]) {
		const ca = (a >> shift) & 0xff;
		const cb = (b >> shift) & 0xff;
		out |= Math.round(ca * (1 - t) + cb * t) << shift;
	}
	return out;
}

function luminance(color: number): number {
	const [r, g, b] = [16, 8, 0].map((shift) => {
		const c = ((color >> shift) & 0xff) / 255;
		return c <= 0.03928 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4;
	}) as [number, number, number];
	return 0.2126 * r + 0.7152 * g + 0.0722 * b;
}

function contrast(a: number, b: number): number {
	const [hi, lo] = [luminance(a), luminance(b)].sort((x, y) => y - x) as [number, number];
	return (hi + 0.05) / (lo + 0.05);
}

describe('BOARD_INK', () => {
	const paper = mix(PAINTING_PAPER, BOARD_INK.paper, BOARD_INK.paperAlpha);

	it('keeps the river text readable on its own band in every chapter', () => {
		const faint = CHAPTER_SCENES.filter(
			({ accent }) =>
				contrast(accent, mix(paper, accent, BOARD_INK.riverWash)) < LARGE_TEXT_CONTRAST,
		);
		expect(faint.map((s) => s.image)).toEqual([]);
	});

	it('draws the grid darker than any accent, so lines read before decoration', () => {
		const ink = contrast(BOARD_INK.ink, paper);
		const louder = CHAPTER_SCENES.filter(({ accent }) => contrast(accent, paper) >= ink);
		expect(louder.map((s) => s.image)).toEqual([]);
	});
});
