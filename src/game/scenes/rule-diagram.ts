import type { GameObjects, Scene } from 'phaser';
import { type Diagram, inWindow, PICTURE_STAGE, type PieceStage } from '../config';
import { FILES, fileOf, RANKS, rankOf, type Square, square } from '../logic/xiangqi';
import { pieceFrame } from '../view';

const BOARD = 0xf1d9a8;
const LINE = 0x6b4a2a;
const RIVER = 0x9cc6d8;
const REACH = 0x2e8b4a;
const CROSS = 0xc0221c;
const REFUSED_ARROW = 0x8a7a6a;
/** The palace diagonals of both sides, as point pairs. */
const PALACE_LINES: readonly (readonly [Square, Square])[] = [0, 7].flatMap((top) => [
	[square(3, top), square(4, top + 1)],
	[square(4, top + 1), square(5, top + 2)],
	[square(5, top), square(4, top + 1)],
	[square(4, top + 1), square(3, top + 2)],
]);

/**
 * A rule's diagram, `size` square and centred on its origin: the board's lines, river and palace inside the window,
 * the pieces in their pictures, a dot on each point red can reach, a cross where it cannot, and the moves as arrows:
 * green when legal, grey when refused.
 * The pieces' textures must be baked at `stage`; the Rulebook bakes the largest pictures.
 */
export function drawDiagram(
	scene: Scene,
	d: Diagram,
	size: number,
	stage: PieceStage = PICTURE_STAGE,
): GameObjects.Container {
	const cell = size / Math.max(d.files, d.ranks);
	const x = (sq: Square): number => (fileOf(sq) - d.file - (d.files - 1) / 2) * cell;
	const y = (sq: Square): number => (rankOf(sq) - d.rank - (d.ranks - 1) / 2) * cell;
	const crossesRiver = d.rank <= 4 && d.rank + d.ranks > 5;
	// Lines run on past the window's edge where the board goes on, so the diagram reads as a cut of a board.
	const stub = cell * 0.4;
	const g = scene.add.graphics();
	g.fillStyle(BOARD).fillRoundedRect(-size / 2, -size / 2, size, size, 10);
	g.lineStyle(2, LINE, 0.8);
	for (let r = d.rank; r < d.rank + d.ranks; r++) {
		const left = square(d.file, r);
		const right = square(d.file + d.files - 1, r);
		g.lineBetween(
			x(left) - (d.file > 0 ? stub : 0),
			y(left),
			x(right) + (d.file + d.files < FILES ? stub : 0),
			y(right),
		);
	}
	for (let f = d.file; f < d.file + d.files; f++) {
		const top = square(f, d.rank);
		const bottom = square(f, d.rank + d.ranks - 1);
		const y0 = y(top) - (d.rank > 0 ? stub : 0);
		const y1 = y(bottom) + (d.rank + d.ranks < RANKS ? stub : 0);
		// Inner files stop at the river; the edge files run across it.
		if (crossesRiver && f > 0 && f < FILES - 1) {
			g.lineBetween(x(top), y0, x(top), y(square(f, 4)));
			g.lineBetween(x(top), y(square(f, 5)), x(top), y1);
		} else g.lineBetween(x(top), y0, x(top), y1);
	}
	if (crossesRiver) {
		const top = y(square(d.file, 4));
		g.fillStyle(RIVER, 0.45).fillRect(-size / 2 + 4, top + 3, size - 8, cell - 6);
	}
	for (const [a, b] of PALACE_LINES)
		if (inWindow(d, a) && inWindow(d, b)) g.lineBetween(x(a), y(a), x(b), y(b));

	const marks = scene.add.graphics();
	for (const { at, mark } of d.marks) {
		if (mark === 'reach') marks.fillStyle(REACH, 0.9).fillCircle(x(at), y(at), cell * 0.17);
		else cross(marks, x(at), y(at), cell * 0.2);
	}

	const pieces = d.pieces.map(({ at, piece }) =>
		scene.add
			.image(x(at), y(at), pieceFrame(piece, stage))
			.setDisplaySize(cell * 0.92, cell * 0.92),
	);

	const arrows = scene.add.graphics();
	for (const { from, to, refused } of d.arrows) {
		const color = refused ? REFUSED_ARROW : REACH;
		const [x0, y0, x1, y1] = [x(from), y(from), x(to), y(to)];
		const len = Math.hypot(x1 - x0, y1 - y0);
		const [ux, uy] = [(x1 - x0) / len, (y1 - y0) / len];
		const [sx, sy] = [x0 + ux * cell * 0.4, y0 + uy * cell * 0.4];
		const [ex, ey] = [x1 - ux * cell * 0.22, y1 - uy * cell * 0.22];
		const head = cell * 0.24;
		arrows
			.lineStyle(cell * 0.1, color, 0.95)
			.lineBetween(sx, sy, ex - ux * head * 0.6, ey - uy * head * 0.6);
		arrows
			.fillStyle(color, 0.95)
			.fillTriangle(
				ex,
				ey,
				ex - ux * head - uy * head * 0.6,
				ey - uy * head + ux * head * 0.6,
				ex - ux * head + uy * head * 0.6,
				ey - uy * head - ux * head * 0.6,
			);
	}
	return scene.add.container(0, 0, [g, marks, ...pieces, arrows]);
}

function cross(g: GameObjects.Graphics, cx: number, cy: number, r: number): void {
	g.lineStyle(Math.max(3, r * 0.45), CROSS, 0.95);
	g.lineBetween(cx - r, cy - r, cx + r, cy + r);
	g.lineBetween(cx - r, cy + r, cx + r, cy - r);
}
