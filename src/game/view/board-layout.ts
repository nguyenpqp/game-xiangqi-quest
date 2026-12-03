import { DESIGN_WIDTH } from '../config';
import { FILES, fileOf, RANKS, rankOf, type Square, square } from '../logic/xiangqi';

/** The board texture is baked at 900x990 with grid points 90 px apart, the first 90 px in from each edge. */
export const BOARD_ART_W = 900;
export const BOARD_ART_GRID = 90;

export const BOARD_SCALE = DESIGN_WIDTH / BOARD_ART_W;
export const GRID = BOARD_ART_GRID * BOARD_SCALE;
export const BOARD_HEIGHT = (RANKS + 1) * GRID;

/** The design-px centre of a grid point, for a board whose top edge is at `top`. */
export function pointOf(sq: Square, top: number): { x: number; y: number } {
	return { x: GRID * (1 + fileOf(sq)), y: top + GRID * (1 + rankOf(sq)) };
}

/** Every square, in board order, with the name a test taps it by. */
export function cells(): { sq: Square; name: string }[] {
	const out: { sq: Square; name: string }[] = [];
	for (let rank = 0; rank < RANKS; rank++) {
		for (let file = 0; file < FILES; file++) {
			out.push({ sq: square(file, rank), name: `cell.${file}.${rank}` });
		}
	}
	return out;
}
