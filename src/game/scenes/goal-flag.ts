import type Phaser from 'phaser';
import type { Square } from '../logic/xiangqi';
import { GRID, pointOf } from '../view';

const POLE = { length: 0.78, width: 4, color: 0x4a2e14, knob: 0xe8b23a };
const CLOTH = { length: 0.6, height: 0.38, color: 0xd62b1e, edge: 0x7a1208 };
const WAVE = { scaleX: 0.84, scaleY: 1.08, duration: 760 };
/** On a piece, the pole stands at its top-right rim, so the flag never covers the character. */
const ON_PIECE = 0.3;

/**
 * A small red swallowtail pennant on a thin pole, planted at the top-right of the piece on `sq`, or on the point
 * itself when `onPiece` is false. It marks the goal; it is no ring, so it never reads as "tap here".
 */
export function drawFlag(
	scene: Phaser.Scene,
	sq: Square,
	top: number,
	onPiece: boolean,
): Phaser.GameObjects.Container {
	const pole = POLE.length * GRID;
	const w = CLOTH.length * GRID;
	const h = CLOTH.height * GRID;
	const stick = scene.add.graphics();
	stick.lineStyle(POLE.width, POLE.color).lineBetween(0, 0, 0, -pole);
	stick.fillStyle(POLE.knob).fillCircle(0, -pole, POLE.width);
	const outline = [
		{ x: 0, y: 0 },
		{ x: w, y: h * 0.12 },
		{ x: w * 0.62, y: h / 2 },
		{ x: w, y: h * 0.88 },
		{ x: 0, y: h },
	];
	const cloth = scene.add
		.polygon(0, -pole + POLE.width, outline, CLOTH.color)
		.setOrigin(0, 0)
		.setStrokeStyle(2, CLOTH.edge);
	const wave = scene.tweens.add({
		targets: cloth,
		...WAVE,
		yoyo: true,
		repeat: -1,
		ease: 'Sine.InOut',
	});
	cloth.once('destroy', () => wave.remove());
	const flag = scene.add.container(0, 0, [stick, cloth]);
	placeFlag(flag, sq, top, onPiece);
	return flag;
}

export function placeFlag(
	flag: Phaser.GameObjects.Container,
	sq: Square,
	top: number,
	onPiece: boolean,
): void {
	const { x, y } = pointOf(sq, top);
	const lean = onPiece ? ON_PIECE * GRID : 0;
	flag.setPosition(x + lean, y - lean);
}
