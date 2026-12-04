import { CHAPTERS, chapterOf, SAGA_SIZE, type Topic } from './chapters';

/** A small white texture the board scene bakes at start; each motion tints it. */
export type Shape =
	| 'petal'
	| 'leaf'
	| 'flake'
	| 'drop'
	| 'mist'
	| 'glow'
	| 'bird'
	| 'blade'
	| 'streak';

/** Where on the screen a motion lives: the board hides the middle, so most motion sits in the top or bottom band. */
export type Band = 'top' | 'bottom' | 'both';

/**
 * One layer of a chapter's background motion. `count` is the most of its objects alive at once.
 * - `fall`: particles that fall over the whole screen (petals, leaves, snow, rain); `speed` in px/s, `sway` the sideways drift.
 * - `drift`: soft shapes that slide `range` px to and fro in a band (mist, clouds).
 * - `cross`: a shape that crosses the band every `everyMs`, in `durationMs` (birds, cranes, wind gusts).
 * - `sway`: blades along the bottom edge that rock (grass).
 * - `twinkle`: glows that fade in and out in a band, `wander` px about their place (fireflies, glints on water).
 * - `pulse`: one glow that breathes at `x`, `y`, fractions of the painting (the moon).
 */
export type Motion =
	| {
			readonly kind: 'fall';
			readonly shape: Shape;
			readonly tint: number;
			readonly count: number;
			readonly speed: number;
			readonly sway: number;
	  }
	| {
			readonly kind: 'drift';
			readonly tint: number;
			readonly alpha: number;
			readonly count: number;
			readonly band: Band;
			readonly range: number;
	  }
	| {
			readonly kind: 'cross';
			readonly shape: Shape;
			readonly tint: number;
			readonly count: number;
			readonly everyMs: number;
			readonly durationMs: number;
	  }
	| { readonly kind: 'sway'; readonly tint: number; readonly count: number }
	| {
			readonly kind: 'twinkle';
			readonly tint: number;
			readonly count: number;
			readonly band: Band;
			readonly wander: number;
	  }
	| { readonly kind: 'pulse'; readonly tint: number; readonly x: number; readonly y: number };

export interface ChapterScene {
	readonly topic: Topic;
	/** File name under `res/img/scenes/`, without `.jpg`. */
	readonly image: string;
	/** A mid-dark tone of the painting, for the board's frame, river band and river text. */
	readonly accent: number;
	readonly motions: readonly Motion[];
}

const MIST = 0xdde5ee;

export const CHAPTER_SCENES: readonly ChapterScene[] = [
	{
		topic: 'chariot',
		image: 'ch01-spring-village',
		accent: 0xa8506a,
		motions: [
			{ kind: 'fall', shape: 'petal', tint: 0xf3a9bb, count: 12, speed: 45, sway: 30 },
			{ kind: 'drift', tint: MIST, alpha: 0.65, count: 4, band: 'both', range: 90 },
		],
	},
	{
		topic: 'soldier',
		image: 'ch04-rice-terraces',
		accent: 0x6b6a28,
		motions: [{ kind: 'fall', shape: 'drop', tint: 0x5f7896, count: 26, speed: 420, sway: 40 }],
	},
	{
		topic: 'cannon',
		image: 'ch02-riverside-fortress',
		accent: 0x5a6470,
		motions: [
			{ kind: 'twinkle', tint: 0xffffff, count: 14, band: 'bottom', wander: 12 },
			{ kind: 'drift', tint: MIST, alpha: 0.65, count: 4, band: 'both', range: 90 },
		],
	},
	{
		topic: 'horse',
		image: 'ch03-grassland',
		accent: 0x3d6e46,
		motions: [
			{ kind: 'sway', tint: 0x6f9a55, count: 14 },
			{ kind: 'cross', shape: 'bird', tint: 0x3a3a3a, count: 3, everyMs: 9000, durationMs: 9000 },
		],
	},
	{
		topic: 'elephant',
		image: 'ch05-bamboo',
		accent: 0x3f6a5e,
		motions: [{ kind: 'fall', shape: 'leaf', tint: 0x7fa86a, count: 12, speed: 50, sway: 40 }],
	},
	{
		topic: 'advisor',
		image: 'ch06-lotus-moon',
		accent: 0x4b5a8c,
		motions: [
			{ kind: 'twinkle', tint: 0xffc933, count: 12, band: 'both', wander: 40 },
			{ kind: 'pulse', tint: 0xfff6d8, x: 0.45, y: 0.08 },
		],
	},
	{
		topic: 'general',
		image: 'ch07-palace-autumn',
		accent: 0x9c4426,
		motions: [{ kind: 'fall', shape: 'leaf', tint: 0xd9542b, count: 12, speed: 55, sway: 45 }],
	},
	{
		topic: 'check',
		image: 'ch08-snow-pass',
		accent: 0x5b6b7a,
		motions: [
			{ kind: 'fall', shape: 'flake', tint: 0xb9c8da, count: 24, speed: 70, sway: 25 },
			{ kind: 'cross', shape: 'streak', tint: 0xb9c8da, count: 2, everyMs: 4000, durationMs: 1800 },
		],
	},
	{
		topic: 'mate1',
		image: 'ch09-cloud-peak',
		accent: 0x4e4136,
		motions: [{ kind: 'drift', tint: MIST, alpha: 0.6, count: 7, band: 'both', range: 140 }],
	},
	{
		topic: 'mate23',
		image: 'ch10-sunset-summit',
		accent: 0xb0541c,
		motions: [
			{ kind: 'drift', tint: 0xffd48a, alpha: 0.5, count: 5, band: 'top', range: 110 },
			{ kind: 'cross', shape: 'bird', tint: 0xfaf6ee, count: 2, everyMs: 12000, durationMs: 11000 },
		],
	},
	{
		topic: 'opening',
		image: 'ch11-dawn-camp',
		accent: 0x9a4a30,
		motions: [
			{ kind: 'drift', tint: 0xf6ead6, alpha: 0.5, count: 5, band: 'both', range: 120 },
			{ kind: 'cross', shape: 'bird', tint: 0x6b5a4a, count: 3, everyMs: 10000, durationMs: 9000 },
		],
	},
	{
		topic: 'middle',
		image: 'ch12-border-river',
		accent: 0x3f5566,
		motions: [
			{ kind: 'fall', shape: 'drop', tint: 0x6a7d8c, count: 18, speed: 400, sway: 30 },
			{ kind: 'twinkle', tint: 0xffffff, count: 8, band: 'both', wander: 14 },
		],
	},
	{
		topic: 'game',
		image: 'ch13-lantern-citadel',
		accent: 0x41476e,
		motions: [
			{ kind: 'twinkle', tint: 0xff9a4a, count: 10, band: 'both', wander: 6 },
			{ kind: 'drift', tint: 0xd8d4cc, alpha: 0.4, count: 4, band: 'top', range: 60 },
		],
	},
];

/** A fixed scramble of a level id, so an endless level shows the same scene each time it loads. */
function mix(n: number): number {
	let h = Math.imul(n ^ 0x9e3779b9, 0x85ebca6b);
	h ^= h >>> 13;
	h = Math.imul(h, 0xc2b2ae35);
	return (h ^ (h >>> 16)) >>> 0;
}

/** Endless levels pick a scene at random, never the scene of the level just before. */
function endlessIndex(levelId: number): number {
	const count = CHAPTER_SCENES.length;
	let index = mix(SAGA_SIZE) % count;
	for (let id = SAGA_SIZE + 1; id <= levelId; id++)
		index = (index + 1 + (mix(id) % (count - 1))) % count;
	return index;
}

/** The scene of a level: the welcome (0) plays in chapter 1, a saga level in its chapter, an endless level at random. */
export function sceneOf(levelId: number): ChapterScene {
	const index =
		levelId > SAGA_SIZE
			? endlessIndex(levelId)
			: CHAPTERS.findIndex((c) => c === chapterOf(levelId));
	return CHAPTER_SCENES[Math.max(0, index)] as ChapterScene;
}
