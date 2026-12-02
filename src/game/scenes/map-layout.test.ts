import { expect, it } from 'vitest';
import { isBoss } from '../config';
import {
	clampOffset,
	depthOf,
	ENDLESS_NODE,
	focusOffset,
	nodePoint,
	nodeSize,
	SAGA_COUNT,
	SEGMENT_COUNT,
	segmentIds,
	segmentSpan,
	stonesAfter,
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
	const bosses = Array.from({ length: SAGA_COUNT }, (_, i) => i + 1).filter(isBoss);
	expect(bosses).toEqual([10, 22, 34, 42, 50, 58, 66, 76, 88, 100]);
	expect(nodeSize(10)).toBeGreaterThan(nodeSize(9));
	expect(nodeSize(ENDLESS_NODE)).toBe(nodeSize(10));
});

it('lays 4 to 6 stones on every gap, smaller toward the top, with all three variants in use', () => {
	const variants = new Set<number>();
	const counts = new Set<number>();
	for (let id = 1; id <= SAGA_COUNT; id++) {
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
	const onScreen = nodePoint(30).y - focusOffset(30);
	expect(onScreen).toBeGreaterThan(0);
	expect(onScreen).toBeLessThan(1280);
});
