import { designView } from '@zp/nibble/library/platform';
import { makeText, reduceMotion } from '@zp/nibble/library/ui';
import type Phaser from 'phaser';
import { type ChapterScene, DESIGN_WIDTH, type Goal, type Level, TOUCH_FX } from '../config';
import { t } from '../i18n';
import { infoLabel } from '../logic/goal';
import type { Move, Square } from '../logic/xiangqi';
import { BOARD_HEIGHT, BOARD_IMAGE, BOARD_SCALE, cells, GRID, pointOf, sceneImage } from '../view';
import { AMBIENCE_DEPTH, playAmbience } from './board-ambience';
import { drawFlag, placeFlag } from './goal-flag';

export const DEPTH = { board: 0, marker: 1, piece: 2, flag: 2.5, dim: 3, mark: 4 } as const;
const DIM = { color: 0x000000, alpha: 0.55 };
export const MARK_COLOR = 0x3ddc84;
/** Not green: a green ring means a piece that answers a check. */
const SELECT_COLOR = 0xffffff;

/** The chapter's painting, covering the view, with its motion over it and under the board. */
export function drawBackground(scene: Phaser.Scene, chapter: ChapterScene): void {
	const view = designView(scene);
	const { key } = sceneImage(chapter.image);
	const bg = scene.add.image(view.x + view.width / 2, view.y + view.height / 2, key);
	bg.setScale(Math.max(view.width / bg.width, view.height / bg.height)).setDepth(
		AMBIENCE_DEPTH.painting,
	);
	playAmbience(scene, chapter.motions, bg.getBounds());
}

/** Draws the board; returns what moves the goal marker onto a goal's square. */
export function drawBoard(scene: Phaser.Scene, level: Level, top: number): (goal: Goal) => void {
	scene.add
		.image(DESIGN_WIDTH / 2, top, BOARD_IMAGE.key)
		.setOrigin(0.5, 0)
		.setScale(BOARD_SCALE)
		.setDepth(DEPTH.board);
	if (level.focus) drawFocus(scene, level.focus, top);
	if (level.goal.type !== 'capture' && level.goal.type !== 'reach') return () => {};
	const onPiece = level.goal.type === 'capture';
	const flag = drawFlag(scene, level.goal.square, top, onPiece)
		.setDepth(DEPTH.flag)
		.setName('board.goal');
	return (goal: Goal) => {
		if (goal.type === 'capture' || goal.type === 'reach')
			placeFlag(flag, goal.square, top, onPiece);
	};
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

/** The goal line and, under it, the moves counter the scene keeps current. */
export function drawInfo(
	scene: Phaser.Scene,
	level: Level,
	y: number,
): { readonly goal: Phaser.GameObjects.Text; readonly moves: Phaser.GameObjects.Text } {
	const text = infoLabel(level);
	return {
		goal: makeText(scene, { x: DESIGN_WIDTH / 2, y, text, size: 34, color: '#3b2614' }),
		moves: makeText(scene, {
			x: DESIGN_WIDTH / 2,
			y: y + 44,
			text: '',
			size: 30,
			color: '#a8321e',
		}),
	};
}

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
			.setStrokeStyle(5, SELECT_COLOR)
			.setDepth(DEPTH.mark),
	];
	const still = reduceMotion();
	targets.forEach(({ to }, i) => {
		const p = pointOf(to, top);
		const mark = occupied(to)
			? scene.add.circle(p.x, p.y, GRID * 0.48).setStrokeStyle(5, 0xff5a4e)
			: scene.add.circle(p.x, p.y, GRID * 0.14, MARK_COLOR, 0.9);
		marks.push(mark.setDepth(DEPTH.mark));
		if (still) return;
		scene.tweens.add({
			targets: mark.setScale(0),
			scale: 1,
			duration: TOUCH_FX.dots.popMs,
			delay: Math.min(i * TOUCH_FX.dots.staggerMs, TOUCH_FX.dots.popMs),
			ease: 'Back.Out',
		});
	});
	return marks;
}

/**
 * "The bot is thinking…" on the river, the one free band of the board; the scene shows it while the bot of a full
 * game looks for its move. Under the board, the Show icons button leaves no room.
 */
export function drawThinking(scene: Phaser.Scene, top: number): Phaser.GameObjects.Text {
	return makeText(scene, {
		x: DESIGN_WIDTH / 2,
		y: top + GRID * 5.5,
		text: t('match.thinking'),
		size: 28,
		color: '#fff4dc',
		outline: { color: '#3b2416', px: 4 },
	})
		.setDepth(DEPTH.mark)
		.setVisible(false);
}
