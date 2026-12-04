import type { Kind, Side } from '../logic/xiangqi';
import { BOOSTERS, boosterLessonAt } from './booster-lessons';
import { CHAPTERS, type Chapter, chapterOf } from './chapters';
import { CURRICULUM } from './curriculum';
import { isFullBoardChapter } from './ideas';
import { INK_BOXES, INK_HULLS, LAYER_SIZE, RING_RADIUS } from './piece-art';

/** One look of every piece in a level. */
export interface PieceStage {
	/** The illustration's share of the stack's ink height; 0 draws the character alone. */
	readonly iconShare: number;
}

/** Each new piece's first level opens on the largest illustration, and the chapter ends on the character alone. */
export const PIECE_STAGES: readonly PieceStage[] = [
	{ iconShare: 0.7 },
	{ iconShare: 0.5 },
	{ iconShare: 0.3 },
	{ iconShare: 0 },
];

/** The look Show icons holds: the largest illustration. */
export const PICTURE_STAGE = PIECE_STAGES[0] as PieceStage;
const CHARACTER_ONLY = PIECE_STAGES.at(-1) as PieceStage;

/** The look `age` levels into a chapter `length` levels long: each look but the last holds a quarter of it, rounded down. */
export function chapterStage(age: number, length: number): PieceStage {
	const step = Math.max(1, Math.floor(length / PIECE_STAGES.length));
	return PIECE_STAGES[Math.min(PIECE_STAGES.length - 1, Math.floor(age / step))] as PieceStage;
}

/** Rows that bring a new thing of their own: a learn or meet row, a booster lesson, a bot style's first use. */
const BRINGS_NEW: ReadonlySet<number> = (() => {
	const bots = new Set<string>();
	const firstBot = (bot: string): boolean => {
		if (bots.has(bot)) return false;
		bots.add(bot);
		return true;
	};
	const boosters = new Set(BOOSTERS.map(boosterLessonAt));
	return new Set(
		CURRICULUM.filter(
			(r) =>
				firstBot(r.bot ?? 'line') ||
				r.role === 'learn' ||
				(r.role === 'familiar' && r.meets) ||
				boosters.has(r.id),
		).map((r) => r.id),
	);
})();

/** The character alone is a new thing: it waits for the first row of its chapter's last look that brings nothing else. */
function characterFrom({ first, last }: Chapter): number {
	let id = first;
	while (chapterStage(id - first, last - first + 1) !== CHARACTER_ONLY) id++;
	while (id < last && BRINGS_NEW.has(id)) id++;
	return id;
}

// A chapter on the full board brings no new piece, so a return to the pictures would undo the step to the character alone.
const CHARACTER_FROM = new Map(
	CHAPTERS.map((c) => [c, isFullBoardChapter(c.topic) ? c.first : characterFrom(c)]),
);

/** The look of a level id by its place in its chapter; endless levels and the full-board chapters are character only. */
export function pieceStage(levelId: number): PieceStage {
	// The welcome, level 0, shows the pictures that the Chariot's chapter opens on.
	if (levelId < 1) return PICTURE_STAGE;
	const chapter = chapterOf(levelId);
	if (!chapter) return CHARACTER_ONLY;
	if (levelId < (CHARACTER_FROM.get(chapter) as number)) {
		const stage = chapterStage(levelId - chapter.first, chapter.last - chapter.first + 1);
		return stage === CHARACTER_ONLY ? (PIECE_STAGES.at(-2) as PieceStage) : stage;
	}
	return CHARACTER_ONLY;
}

/** Layer-image px between the illustration's ink and the character's ink. */
export const PIECE_GAP = 2;

/** Where a layer image's centre goes on a `LAYER_SIZE` piece texture, and its scale. */
export interface LayerPlace {
	readonly key: string;
	readonly x: number;
	readonly y: number;
	readonly scale: number;
}

export interface PiecePlace {
	readonly icon: LayerPlace | null;
	readonly char: LayerPlace;
}

const CENTRE = LAYER_SIZE / 2;

function inkBox(layer: string): readonly [number, number, number, number] {
	const box = INK_BOXES[layer];
	if (!box) throw new Error(`no measured ink box for ${layer}: run scripts/measure-pieces.ts`);
	return box;
}

/** A layer scaled so its ink is `height` tall, the middle of its ink on (CENTRE, `inkMid`). */
function place(layer: string, height: number, inkMid: number): LayerPlace {
	const [left, top, right, bottom] = inkBox(layer);
	const scale = height / (bottom - top);
	return {
		key: `pieces/${layer}`,
		x: CENTRE - scale * ((left + right) / 2 - CENTRE),
		y: inkMid - scale * ((top + bottom) / 2 - CENTRE),
		scale,
	};
}

/** The illustration above the character, `height` tall in all, centred on the face and moved down by `shift`. */
function stack(
	stage: PieceStage,
	side: Side,
	kind: Kind,
	height: number,
	shift: number,
): PiecePlace {
	const iconH = stage.iconShare * height;
	const gap = iconH > 0 ? PIECE_GAP : 0;
	const charH = height - iconH;
	const top = CENTRE - (iconH + gap + charH) / 2 + shift;
	return {
		icon: iconH > 0 ? place(`icon-${kind}`, iconH, top + iconH / 2) : null,
		char: place(`char-${side}-${kind}`, charH, top + iconH + gap + charH / 2),
	};
}

/** The [lowest, highest] extra shift down that keeps all the stack's ink inside the gold ring; empty when low > high. */
function shiftRoom({ icon, char }: PiecePlace): [number, number] {
	let low = -Infinity;
	let high = Infinity;
	for (const at of icon ? [icon, char] : [char]) {
		const hull = INK_HULLS[at.key.slice('pieces/'.length)];
		if (!hull) throw new Error(`no measured outline for ${at.key}: run scripts/measure-pieces.ts`);
		for (const [u, v] of hull) {
			const dx = at.x + at.scale * (u - CENTRE) - CENTRE;
			const dy = at.y + at.scale * (v - CENTRE) - CENTRE;
			if (Math.abs(dx) > RING_RADIUS) return [Infinity, -Infinity];
			const reach = Math.sqrt(RING_RADIUS ** 2 - dx ** 2);
			low = Math.max(low, -dy - reach);
			high = Math.min(high, -dy + reach);
		}
	}
	return [low, high];
}

/**
 * The largest stack of the stage's split that fits inside the gold ring, found by bisection on its height, at the
 * middle of the shifts that keep it there. Each side and kind fits its own ink, so every piece holds the split.
 */
export function piecePlacement(stage: PieceStage, side: Side, kind: Kind): PiecePlace {
	let fits = 0;
	let misses = LAYER_SIZE;
	for (let i = 0; i < 30; i++) {
		const height = (fits + misses) / 2;
		const [low, high] = shiftRoom(stack(stage, side, kind, height, 0));
		if (low <= high) fits = height;
		else misses = height;
	}
	const [low, high] = shiftRoom(stack(stage, side, kind, fits, 0));
	return stack(stage, side, kind, fits, (low + high) / 2);
}
