import { CHAPTERS, type Chapter, DESIGN_HEIGHT, isBoss, SAGA_SIZE, WELCOME_LEVEL } from '../config';

/** The welcome's node 0 below level 1, saga levels 1..SAGA_SIZE, then one Endless node above the last one on the same path. */
export const WELCOME_NODE = WELCOME_LEVEL.id;
export const ENDLESS_NODE = SAGA_SIZE + 1;
/** Levels per culling segment: a segment is built as one unit and shown only near the view. */
const SEGMENT = 5;

const STEP = 110;
const TOP_PAD = 200;
const BOTTOM_PAD = 200;
const MID_X = 360;
const SWAY = 190;
const SWAY_RATE = 0.9;
/** Node art widths at depth 1; the art is a stone seen from a low angle, wider than tall. */
const NODE_WIDTH = 112;
/** A boss is a city gate, a little taller than wide: no wider than this, so its roof clears the next node. */
const GATE_WIDTH = 120;
const ENDLESS_WIDTH = 148;
/** The depth scale of the Endless node, the farthest point: the saga shrinks to it from 1 at level 1. */
const FAR_DEPTH = 0.72;
const SEGMENT_MARGIN = 140;
/** Where the focused node sits in the frame, from its top: low, so the levels ahead show above it. */
const FOCUS_Y = 820;

export const WORLD_HEIGHT = TOP_PAD + (ENDLESS_NODE - WELCOME_NODE) * STEP + BOTTOM_PAD;

export interface Point {
	readonly x: number;
	readonly y: number;
}

export interface Stone extends Point {
	readonly scale: number;
	/** 1..3, the stone art to use. */
	readonly variant: number;
}

/** The path is one smooth curve; `u` is a node number that may fall between two nodes. */
function curve(u: number): Point {
	return { x: MID_X + SWAY * Math.sin(SWAY_RATE * u), y: TOP_PAD + (ENDLESS_NODE - u) * STEP };
}

export function nodePoint(id: number): Point {
	return curve(id);
}

/** The node's width at depth 1; draw it at `nodeSize(id) * depthOf(id)`. */
export function nodeSize(id: number): number {
	if (isBoss(id)) return GATE_WIDTH;
	return id === ENDLESS_NODE ? ENDLESS_WIDTH : NODE_WIDTH;
}

/** How near a point of the path is: 1 at level 1, `FAR_DEPTH` at the Endless node, so the climb reads as distance. */
export function depthOf(u: number): number {
	const share = (Math.min(Math.max(u, 1), ENDLESS_NODE) - 1) / (ENDLESS_NODE - 1);
	return 1 - (1 - FAR_DEPTH) * share;
}

/**
 * The 4 to 6 stones on the gap from node `id` to the next, along the curve, at the depth of their place on it.
 * The sideways wobble keeps them off a ruler line; both it and the variants are fixed by the id, not random.
 */
export function stonesAfter(id: number): Stone[] {
	const count = 4 + ((id * 5) % 3);
	return Array.from({ length: count }, (_, j) => {
		const t = (j + 1) / (count + 1);
		const p = curve(id + t);
		return {
			x: p.x + 7 * Math.sin((id * 7 + j) * 1.7),
			y: p.y,
			scale: depthOf(id + t),
			variant: ((id * 2 + j) % 3) + 1,
		};
	});
}

export function segmentOf(id: number): number {
	return Math.max(0, Math.floor((id - 1) / SEGMENT));
}

export const SEGMENT_COUNT = segmentOf(ENDLESS_NODE) + 1;

/** Node ids of a segment; the first also holds the welcome's node, the last the Endless node. */
export function segmentIds(segment: number): number[] {
	const first = segment === 0 ? WELCOME_NODE : segment * SEGMENT + 1;
	const last = Math.min((segment + 1) * SEGMENT, ENDLESS_NODE);
	return Array.from({ length: last - first + 1 }, (_, i) => first + i);
}

/** The world rows a segment can draw on: its nodes and the path up to the next segment. */
export function segmentSpan(segment: number): { top: number; bottom: number } {
	const ids = segmentIds(segment);
	const upTo = Math.min((ids.at(-1) as number) + 1, ENDLESS_NODE);
	return {
		top: nodePoint(upTo).y - SEGMENT_MARGIN,
		bottom: nodePoint(ids[0] as number).y + SEGMENT_MARGIN,
	};
}

export function clampOffset(offset: number): number {
	return Math.min(Math.max(offset, 0), WORLD_HEIGHT - DESIGN_HEIGHT);
}

export function focusOffset(id: number): number {
	return clampOffset(nodePoint(Math.min(id, ENDLESS_NODE)).y - FOCUS_Y);
}

/**
 * The boss scene's view of `chapter`, the chapter its boss opens: its levels centred in the frame, but the first level
 * no lower than half a step from the bottom, so a chapter taller than the frame shows its start.
 */
export function chapterOffset(chapter: Chapter): number {
	const first = nodePoint(chapter.first).y;
	const centred = (first + nodePoint(chapter.last).y - DESIGN_HEIGHT) / 2;
	return clampOffset(Math.max(centred, first - (DESIGN_HEIGHT - STEP / 2)));
}

/** The world rows of chapter `index`'s region: from halfway below its first level to halfway above its boss. */
export function regionSpan(index: number): { top: number; bottom: number } {
	const chapter = CHAPTERS[index];
	if (!chapter) throw new Error(`no chapter ${index}`);
	return {
		top: index === CHAPTERS.length - 1 ? 0 : curve(chapter.last + 0.5).y,
		bottom: index === 0 ? WORLD_HEIGHT : curve(chapter.first - 0.5).y,
	};
}

/** The chapter title scroll's size at depth 1. */
export const TITLE_SIZE = { width: 230, height: 84 } as const;
/** How far a boss's gate (its flag included) and a stone rise above and reach below their node point, at depth 1. */
const RISE = { boss: 95, stone: 45 } as const;
/** The gate's flag flies past its right side. */
const GATE_REACH = 85;
const SINK = 40;
/** The scroll's rods and hanging lanterns reach this far past its paper on each side. */
const TITLE_REACH = 30;
const TITLE_X = [
	TITLE_SIZE.width / 2 + TITLE_REACH,
	720 - TITLE_SIZE.width / 2 - TITLE_REACH,
] as const;
/** Path positions, from the first level, where the title may hang, best first; it takes the first with `TITLE_ROOM`. */
const TITLE_SHIFTS = [0, -0.25, 0.25, -0.5, 0.5, 0.75, 1, 1.25, 1.5] as const;
const TITLE_ROOM = 20;

interface Box {
	readonly left: number;
	readonly right: number;
	readonly top: number;
	readonly bottom: number;
}

export function nodeBox(id: number): Box {
	const { x, y } = nodePoint(id);
	const depth = depthOf(id);
	const half = (isBoss(id) ? GATE_REACH : nodeSize(id) / 2) * depth;
	const rise = isBoss(id) ? RISE.boss : RISE.stone;
	return { left: x - half, right: x + half, top: y - rise * depth, bottom: y + SINK * depth };
}

/** The title scroll's depth scale: that of its chapter's first level. */
export function titleDepth(index: number): number {
	return depthOf((CHAPTERS[index] as Chapter).first);
}

export function titleBox(spot: Point, depth: number): Box {
	const w = (TITLE_SIZE.width / 2 + TITLE_REACH) * depth;
	const h = (TITLE_SIZE.height / 2) * depth;
	return { left: spot.x - w, right: spot.x + w, top: spot.y - h, bottom: spot.y + h };
}

/** The empty space between two boxes: negative when they overlap. */
export function boxGap(a: Box, b: Box): number {
	return Math.max(a.left - b.right, b.left - a.right, a.top - b.bottom, b.top - a.bottom);
}

/**
 * Where chapter `index`'s title scroll hangs: at a side of the path near its first level, clear of the nodes around it,
 * the previous boss's gate included.
 */
export function titleSpot(index: number): Point {
	const chapter = CHAPTERS[index];
	if (!chapter) throw new Error(`no chapter ${index}`);
	let best = { spot: curve(chapter.first), room: -Infinity };
	for (const shift of TITLE_SHIFTS) {
		for (const x of TITLE_X) {
			const spot = { x, y: curve(chapter.first + shift).y };
			const box = titleBox(spot, titleDepth(index));
			let room = Infinity;
			for (let id = Math.max(chapter.first - 2, WELCOME_NODE); id <= chapter.first + 2; id++) {
				room = Math.min(room, boxGap(box, nodeBox(id)));
			}
			if (room >= TITLE_ROOM) return spot;
			if (room > best.room) best = { spot, room };
		}
	}
	return best.spot;
}
