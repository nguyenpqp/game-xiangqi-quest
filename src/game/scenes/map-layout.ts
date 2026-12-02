import { DESIGN_HEIGHT, WELCOME_LEVEL } from '../config';

/** The welcome's node 0 below level 1, saga levels 1..60, then one Endless node above level 60 on the same path. */
export const WELCOME_NODE = WELCOME_LEVEL.id;
export const SAGA_COUNT = 60;
export const ENDLESS_NODE = SAGA_COUNT + 1;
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
const BIG_NODE_WIDTH = 148;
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

export function isBoss(id: number): boolean {
	return id >= 1 && id <= SAGA_COUNT && id % 10 === 0;
}

/** The node's width at depth 1; draw it at `nodeSize(id) * depthOf(id)`. */
export function nodeSize(id: number): number {
	return isBoss(id) || id === ENDLESS_NODE ? BIG_NODE_WIDTH : NODE_WIDTH;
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
