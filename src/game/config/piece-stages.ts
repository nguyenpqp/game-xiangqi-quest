import type { Kind, Side } from '../logic/xiangqi';
import { INK_BOXES, LAYER_SIZE } from './piece-art';

export interface PieceStage {
	readonly fromLevel: number;
	readonly iconScale: number;
	readonly iconAlpha: number;
	readonly charScale: number;
	/** Layer-image px the illustration and character move down from the face's centre, where their ink fits best. */
	readonly shift: number;
}

/**
 * One step after each boss milestone, so the player ends the saga on traditional pieces. The scales keep every kind's ink
 * on the face with `PIECE_GAP` between the illustration and the character, filling the face's height.
 */
export const PIECE_STAGES: readonly PieceStage[] = [
	{ fromLevel: 1, iconScale: 0.52, iconAlpha: 1, charScale: 0.42, shift: 1 },
	{ fromLevel: 11, iconScale: 0.45, iconAlpha: 1, charScale: 0.49, shift: 0 },
	{ fromLevel: 21, iconScale: 0.38, iconAlpha: 0.8, charScale: 0.56, shift: -0.5 },
	{ fromLevel: 31, iconScale: 0.32, iconAlpha: 0.55, charScale: 0.62, shift: -1 },
	{ fromLevel: 41, iconScale: 0.26, iconAlpha: 0.45, charScale: 0.67, shift: -1.5 },
];

/** The stage of a level id; the endless tail (61 and up) keeps the last one. */
export function pieceStage(levelId: number): PieceStage {
	let stage = PIECE_STAGES[0] as PieceStage;
	for (const s of PIECE_STAGES) if (s.fromLevel <= levelId) stage = s;
	return stage;
}

/** Layer-image px between the illustration's ink and the character's ink. */
export const PIECE_GAP = 4;

/** Where a layer image's centre goes on a `LAYER_SIZE` piece texture, and its scale. */
export interface LayerPlace {
	readonly key: string;
	readonly x: number;
	readonly y: number;
	readonly scale: number;
}

const CENTRE = LAYER_SIZE / 2;
const tallest = (prefix: string) =>
	Math.max(
		...Object.entries(INK_BOXES).flatMap(([key, b]) =>
			key.startsWith(prefix) ? [b[3] - b[1]] : [],
		),
	);
const ICON_H = tallest('icon-');
const CHAR_H = tallest('char-');

/** A layer placed so the middle of its ink lands on (CENTRE, `inkMid`). */
function place(layer: string, scale: number, inkMid: number): LayerPlace {
	const box = INK_BOXES[layer];
	if (!box) throw new Error(`no measured ink box for ${layer}: run scripts/measure-pieces.ts`);
	const [left, top, right, bottom] = box;
	return {
		key: `pieces/${layer}`,
		x: CENTRE - scale * ((left + right) / 2 - CENTRE),
		y: inkMid - scale * ((top + bottom) / 2 - CENTRE),
		scale,
	};
}

/**
 * The illustration above the character, the pair centred on the face. Every kind of a stage shares the two rows, sized
 * by the tallest ink, so the characters line up across the board.
 */
export function piecePlacement(
	stage: PieceStage,
	side: Side,
	kind: Kind,
): { icon: LayerPlace; char: LayerPlace } {
	const iconH = ICON_H * stage.iconScale;
	const charH = CHAR_H * stage.charScale;
	const top = CENTRE - (iconH + PIECE_GAP + charH) / 2 + stage.shift;
	return {
		icon: place(`icon-${kind}`, stage.iconScale, top + iconH / 2),
		char: place(`char-${side}-${kind}`, stage.charScale, top + iconH + PIECE_GAP + charH / 2),
	};
}
