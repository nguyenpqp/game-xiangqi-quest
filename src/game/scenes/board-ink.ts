import { makeText } from '@zp/nibble/library/ui';
import type { GameObjects, Scene } from 'phaser';
import { BOARD_INK, DESIGN_WIDTH } from '../config';
import { FILES, RANKS } from '../logic/xiangqi';
import { BOARD_HEIGHT, BOARD_SCALE, BOARD_ART_GRID as G, GRID, BOARD_ART_W as W } from '../view';
import { bakeTexture } from './ambience-textures';

const H = (RANKS + 1) * G;
const INK_KEY = 'board/ink';
const LINE = { border: 7, grid: 4, mark: 3 } as const;
/** The paper's edge fades over this many stacked layers. */
const FEATHER = 4;
/** The river's four characters, at x in grid units from the board's left edge. */
const RIVER_TEXT = [
	['楚', 2.5],
	['河', 3.9],
	['漢', 6.1],
	['界', 7.5],
] as const;

const x = (file: number) => G * (1 + file);
const y = (rank: number) => G * (1 + rank);

/** The L-shaped corners around the Cannon and Soldier starting points; off-board corners are left out. */
function pointMarks(g: GameObjects.Graphics): void {
	const points = [
		...[1, 7].flatMap((file) => [2, 7].map((rank) => [file, rank] as const)),
		...[0, 2, 4, 6, 8].flatMap((file) => [3, 6].map((rank) => [file, rank] as const)),
	];
	const gap = 8;
	const arm = 20;
	g.lineStyle(LINE.mark, BOARD_INK.ink);
	for (const [file, rank] of points) {
		for (const dx of [-1, 1]) {
			if (file + dx < 0 || file + dx >= FILES) continue;
			for (const dy of [-1, 1]) {
				const cx = x(file) + dx * gap;
				const cy = y(rank) + dy * gap;
				g.beginPath()
					.moveTo(cx, cy + dy * arm)
					.lineTo(cx, cy)
					.lineTo(cx + dx * arm, cy)
					.strokePath();
			}
		}
	}
}

/** Paper wash, ink grid, palace diagonals and point marks: the same for every chapter. */
function drawInk(g: GameObjects.Graphics): void {
	const layerAlpha = 1 - (1 - BOARD_INK.paperAlpha) ** (1 / FEATHER);
	for (let i = 0; i < FEATHER; i++) {
		const inset = 18 + i * 6;
		g.fillStyle(BOARD_INK.paper, layerAlpha);
		g.fillRoundedRect(inset, inset, W - inset * 2, H - inset * 2, 30 - i * 4);
	}
	g.lineStyle(LINE.grid, BOARD_INK.ink);
	for (let rank = 1; rank < RANKS - 1; rank++) g.lineBetween(x(0), y(rank), x(FILES - 1), y(rank));
	for (let file = 1; file < FILES - 1; file++) {
		g.lineBetween(x(file), y(0), x(file), y(4));
		g.lineBetween(x(file), y(5), x(file), y(RANKS - 1));
	}
	for (const rank of [0, 7]) {
		g.lineBetween(x(3), y(rank), x(5), y(rank + 2));
		g.lineBetween(x(5), y(rank), x(3), y(rank + 2));
	}
	pointMarks(g);
	g.lineStyle(LINE.border, BOARD_INK.ink);
	g.strokeRect(x(0), y(0), x(FILES - 1) - x(0), y(RANKS - 1) - y(0));
}

/** Two frame lines, in design px: inset from the board's edge, line width, corner radius. */
const FRAME = [
	[32, 4, 13],
	[43, 1.6, 6],
] as const;

/** The ink-wash board with its top edge at `top`; the chapter's `accent` colours its frame, river band and river text. */
export function drawInkBoard(scene: Scene, accent: number, top: number, depth: number): void {
	bakeTexture(scene, INK_KEY, W, H, drawInk);
	scene.add
		.image(DESIGN_WIDTH / 2, top, INK_KEY)
		.setOrigin(0.5, 0)
		.setScale(BOARD_SCALE)
		.setDepth(depth);
	const riverY = top + GRID * 5.5;
	scene.add
		.rectangle(DESIGN_WIDTH / 2, riverY, GRID * (FILES - 1), GRID, accent, BOARD_INK.riverWash)
		.setDepth(depth);
	for (const [inset, line, radius] of FRAME) {
		scene.add
			.rectangle(
				DESIGN_WIDTH / 2,
				top + BOARD_HEIGHT / 2,
				DESIGN_WIDTH - inset * 2,
				BOARD_HEIGHT - inset * 2,
			)
			.setRounded(radius)
			.setStrokeStyle(line, accent)
			.setDepth(depth);
	}
	const color = `#${accent.toString(16).padStart(6, '0')}`;
	for (const [char, at] of RIVER_TEXT) {
		makeText(scene, { x: GRID * at, y: riverY, text: char, size: 46, color }).setDepth(depth);
	}
}
