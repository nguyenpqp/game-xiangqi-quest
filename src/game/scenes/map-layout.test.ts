import { expect, it } from 'vitest';
import { CHAPTERS, isBoss, SAGA_SIZE } from '../config';
import {
	boxGap,
	chapterOffset,
	clampOffset,
	depthOf,
	ENDLESS_NODE,
	focusOffset,
	nodeBox,
	nodePoint,
	nodeSize,
	regionSpan,
	SEGMENT_COUNT,
	segmentIds,
	segmentSpan,
	stonesAfter,
	titleBox,
	titleDepth,
	titleSpot,
	WELCOME_NODE,
	WORLD_HEIGHT,
} from './map-layout';

it('puts the welcome at the bottom and every later node higher, inside the 720 px width', () => {
	for (let id = WELCOME_NODE; id < ENDLESS_NODE; id++) {
		expect(nodePoint(id + 1).y).toBeLessThan(nodePoint(id).y);
	}
	for (let id = WELCOME_NODE; id <= ENDLESS_NODE; id++) {
		const { x, y } = nodePoint(id);
		expect(x - nodeSize(id) / 2).toBeGreaterThan(0);
		expect(x + nodeSize(id) / 2).toBeLessThan(720);
		expect(y).toBeGreaterThan(0);
		expect(y).toBeLessThan(WORLD_HEIGHT);
	}
});

it("marks each chapter's boss as a larger node, and the Endless node too", () => {
	const bosses = Array.from({ length: SAGA_SIZE }, (_, i) => i + 1).filter(isBoss);
	expect(bosses).toEqual([12, 24, 36, 50, 62, 72, 82, 92, 100, 112, 122, 132, 142]);
	expect(nodeSize(12)).toBeGreaterThan(nodeSize(11));
	expect(nodeSize(ENDLESS_NODE)).toBeGreaterThan(nodeSize(11));
});

it('lays 4 to 6 stones on every gap, smaller toward the top, with all three variants in use', () => {
	const variants = new Set<number>();
	const counts = new Set<number>();
	for (let id = 1; id <= SAGA_SIZE; id++) {
		const stones = stonesAfter(id);
		counts.add(stones.length);
		for (const s of stones) {
			variants.add(s.variant);
			expect(s.y).toBeLessThan(nodePoint(id).y);
			expect(s.y).toBeGreaterThan(nodePoint(id + 1).y);
		}
		const scales = stones.map((s) => s.scale);
		expect(scales).toEqual([...scales].sort((a, b) => b - a));
	}
	expect([...counts].sort()).toEqual([4, 5, 6]);
	expect([...variants].sort()).toEqual([1, 2, 3]);
});

/** The stone art is 168x102: a node is about 0.6 as tall as it is wide. */
const height = (id: number) => nodeSize(id) * depthOf(id) * (102 / 168);

it('draws later nodes farther away, but every node stays a tap target of at least 32 px', () => {
	for (let id = 1; id < ENDLESS_NODE; id++) {
		expect(depthOf(id + 1)).toBeLessThan(depthOf(id));
		expect(height(id)).toBeGreaterThanOrEqual(32);
	}
	expect(depthOf(1)).toBe(1);
	expect(stonesAfter(59)[0]?.scale).toBeLessThan(stonesAfter(1)[0]?.scale ?? 0);
});

it('splits the nodes into segments that cover every node once, and span the node rows', () => {
	const ids = Array.from({ length: SEGMENT_COUNT }, (_, s) => segmentIds(s)).flat();
	expect(ids).toEqual(Array.from({ length: ENDLESS_NODE + 1 }, (_, i) => WELCOME_NODE + i));
	for (let s = 0; s < SEGMENT_COUNT; s++) {
		const { top, bottom } = segmentSpan(s);
		for (const id of segmentIds(s)) {
			expect(nodePoint(id).y).toBeGreaterThan(top);
			expect(nodePoint(id).y).toBeLessThan(bottom);
		}
	}
});

it('opens the map on the next level, kept inside the world', () => {
	expect(focusOffset(1)).toBe(WORLD_HEIGHT - 1280);
	expect(focusOffset(ENDLESS_NODE)).toBe(0);
	expect(clampOffset(-50)).toBe(0);
	for (let id = WELCOME_NODE; id <= ENDLESS_NODE; id++) {
		const onScreen = nodePoint(id).y - focusOffset(id);
		expect(onScreen, `node ${id}`).toBeGreaterThan(0);
		expect(onScreen, `node ${id}`).toBeLessThan(1280);
	}
});

it('frames the chapter a boss opens: every level when it fits, else an unbroken run from its first level', () => {
	for (const chapter of CHAPTERS.slice(1)) {
		const offset = chapterOffset(chapter);
		const ids = Array.from(
			{ length: chapter.last - chapter.first + 1 },
			(_, i) => chapter.first + i,
		);
		const shown = ids.filter((id) => {
			const onScreen = nodePoint(id).y - offset;
			return onScreen > 0 && onScreen < 1280;
		});
		const fits = nodePoint(chapter.first).y - nodePoint(chapter.last).y < 1280;
		expect(shown, `chapter from ${chapter.first}`).toEqual(fits ? ids : ids.slice(0, shown.length));
		expect(shown.length, `chapter from ${chapter.first}`).toBeGreaterThan(ids.length / 2);
	}
});

it('gives each chapter one region, stacked without gap or overlap from the bottom of the world to its top', () => {
	expect(regionSpan(0).bottom).toBe(WORLD_HEIGHT);
	expect(regionSpan(CHAPTERS.length - 1).top).toBe(0);
	for (let i = 1; i < CHAPTERS.length; i++) {
		expect(regionSpan(i).bottom).toBe(regionSpan(i - 1).top);
	}
	CHAPTERS.forEach((c, i) => {
		const { top, bottom } = regionSpan(i);
		for (const id of [c.first, c.last]) {
			expect(nodePoint(id).y).toBeGreaterThan(top);
			expect(nodePoint(id).y).toBeLessThan(bottom);
		}
	});
});

it("hangs each chapter's title scroll near its first level, clear of every node and gate, inside the frame", () => {
	CHAPTERS.forEach((c, i) => {
		const spot = titleSpot(i);
		const box = titleBox(spot, titleDepth(i));
		expect(box.left).toBeGreaterThanOrEqual(0);
		expect(box.right).toBeLessThanOrEqual(720);
		expect(Math.abs(spot.y - nodePoint(c.first).y)).toBeLessThanOrEqual(165);
		for (let id = Math.max(c.first - 3, WELCOME_NODE); id <= c.first + 3; id++) {
			expect(boxGap(box, nodeBox(id))).toBeGreaterThanOrEqual(0);
		}
	});
});
