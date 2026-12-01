import { designView } from '@zp/nibble/library/platform';
import { makeText } from '@zp/nibble/library/ui';
import type Phaser from 'phaser';
import { DESIGN_WIDTH, type Level } from '../config';
import { t } from '../i18n';
import type { Move, Square } from '../logic/xiangqi';
import {
	BG_IMAGE,
	BOARD_HEIGHT,
	BOARD_IMAGE,
	BOARD_SCALE,
	cells,
	GRID,
	MARKER_TARGET,
	pointOf,
} from '../view';

/** Draw order on the board. */
export const DEPTH = { board: 0, marker: 1, piece: 2, dim: 3, mark: 4 } as const;
const DIM = { color: 0x000000, alpha: 0.55 };
const MARK_COLOR = 0x3ddc84;

const GOAL_TEXT = {
	capture: 'board.goal.capture',
	reach: 'board.goal.reach',
	check: 'board.goal.check',
	mate: 'board.goal.mate',
	captureAll: 'board.goal.captureAll',
} as const;

/** The play background, covering all the camera shows. */
export function drawBackground(scene: Phaser.Scene): void {
	const view = designView(scene);
	const bg = scene.add.image(view.x + view.width / 2, view.y + view.height / 2, BG_IMAGE.key);
	bg.setScale(Math.max(view.width / bg.width, view.height / bg.height));
}

/** The board with its top edge at `top`, the dimmed area outside `focus` and the goal's marked square. */
export function drawBoard(scene: Phaser.Scene, level: Level, top: number): void {
	scene.add
		.image(DESIGN_WIDTH / 2, top, BOARD_IMAGE.key)
		.setOrigin(0.5, 0)
		.setScale(BOARD_SCALE)
		.setDepth(DEPTH.board);
	if (level.focus) drawFocus(scene, level.focus, top);
	if (level.goal.type === 'capture' || level.goal.type === 'reach') {
		const { x, y } = pointOf(level.goal.square, top);
		scene.add.image(x, y, MARKER_TARGET).setDepth(DEPTH.marker).setName('board.goal');
	}
}

/** One tap zone per grid point, named `cell.<file>.<rank>`. */
export function drawCells(scene: Phaser.Scene, top: number, tap: (sq: Square) => void): void {
	for (const { sq, name } of cells()) {
		const { x, y } = pointOf(sq, top);
		scene.add
			.zone(x, y, GRID, GRID)
			.setName(name)
			.setInteractive()
			.on('pointerdown', () => tap(sq));
	}
}

/** Four dim bands around the lit rectangle of files and ranks. */
function drawFocus(scene: Phaser.Scene, focus: NonNullable<Level['focus']>, top: number): void {
	const left = GRID * (focus.files[0] + 0.5);
	const right = GRID * (focus.files[1] + 1.5);
	const litTop = top + GRID * (focus.ranks[0] + 0.5);
	const litBottom = top + GRID * (focus.ranks[1] + 1.5);
	const bottom = top + BOARD_HEIGHT;
	const band = (x: number, y: number, w: number, h: number) =>
		scene.add.rectangle(x, y, w, h, DIM.color, DIM.alpha).setOrigin(0, 0).setDepth(DEPTH.dim);
	band(0, top, DESIGN_WIDTH, litTop - top);
	band(0, litBottom, DESIGN_WIDTH, bottom - litBottom);
	band(0, litTop, left, litBottom - litTop);
	band(right, litTop, DESIGN_WIDTH - right, litBottom - litTop);
}

/** The goal line and the moves-left counter above the board; returns the counter. */
export function drawInfo(scene: Phaser.Scene, level: Level, y: number): Phaser.GameObjects.Text {
	const goal = t(GOAL_TEXT[level.goal.type]);
	makeText(scene, { x: DESIGN_WIDTH / 2, y, text: goal, size: 34, color: '#3b2614' });
	return makeText(scene, { x: DESIGN_WIDTH / 2, y: y + 44, text: '', size: 30, color: '#a8321e' });
}

/** A ring on the selected piece and a dot on each legal target (a ring where it captures). */
export function drawSelection(
	scene: Phaser.Scene,
	from: Square,
	targets: readonly Move[],
	occupied: (sq: Square) => boolean,
	top: number,
): Phaser.GameObjects.GameObject[] {
	const at = pointOf(from, top);
	const marks: Phaser.GameObjects.GameObject[] = [
		scene.add
			.circle(at.x, at.y, GRID * 0.48)
			.setStrokeStyle(5, MARK_COLOR)
			.setDepth(DEPTH.mark),
	];
	for (const { to } of targets) {
		const p = pointOf(to, top);
		const mark = occupied(to)
			? scene.add.circle(p.x, p.y, GRID * 0.48).setStrokeStyle(5, 0xff5a4e)
			: scene.add.circle(p.x, p.y, GRID * 0.14, MARK_COLOR, 0.9);
		marks.push(mark.setDepth(DEPTH.mark));
	}
	return marks;
}
