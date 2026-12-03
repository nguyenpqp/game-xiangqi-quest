import { type GameObjects, Math as PMath, type Scene } from 'phaser';
import type { Square } from '../logic/xiangqi';
import { GRID, pointOf } from '../view';

const POLE = {
	length: 0.78,
	width: 8,
	shade: 0x2e1a0a,
	wood: 0x6b4120,
	light: 0xb07a45,
	knob: 0xe8b23a,
	knobEdge: 0x9a6a14,
};
const CLOTH = {
	length: 0.6,
	height: 0.38,
	body: 0xd62b1e,
	lit: 0xff7a5c,
	shade: 0x6e0f08,
	edge: 0x4a0a05,
	trim: 0xe8b23a,
};
const WAVE = { scaleX: 0.84, scaleY: 1.08, duration: 760 };
/**
 * In grid steps. A piece fills its whole cell, so on a piece the pole's foot stands on its upper-right rim and the
 * flag rises into the free gap between the diagonal points: it covers no character, neither the target's nor a
 * neighbour's.
 */
const ON_BOARD = { size: 0.45, rim: { x: 0.42, y: -0.22 }, point: { x: 0, y: 0.1 } };
const SAMPLES = 8;
/** The cloth's notch sits here along its length; the folds stay left of it. */
const NOTCH = 0.62;

/**
 * A red swallowtail pennant on a wooden pole with a gold ball, planted on the rim of the piece on `sq`, or on the point
 * itself when `onPiece` is false. It marks the goal; it is no ring, so it never reads as "tap here".
 */
export function drawFlag(
	scene: Scene,
	sq: Square,
	top: number,
	onPiece: boolean,
): GameObjects.Container {
	const flag = pennant(scene, GRID * ON_BOARD.size);
	placeFlag(flag, sq, top, onPiece);
	return flag;
}

/** The waving pennant on its pole, `size` setting its scale (the board's grid step); its origin is the pole's foot. */
export function pennant(scene: Scene, size: number): GameObjects.Container {
	const pole = POLE.length * size;
	const cloth = drawCloth(scene, CLOTH.length * size, CLOTH.height * size).setPosition(
		POLE.width / 2,
		-pole + POLE.width,
	);
	const wave = scene.tweens.add({
		targets: cloth,
		...WAVE,
		yoyo: true,
		repeat: -1,
		ease: 'Sine.InOut',
	});
	cloth.once('destroy', () => wave.remove());
	return scene.add.container(0, 0, [drawPole(scene, pole), cloth]);
}

function drawPole(scene: Scene, length: number): GameObjects.Graphics {
	const g = scene.add.graphics();
	const half = POLE.width / 2;
	g.fillStyle(0x000000, 0.3).fillEllipse(half, 0, POLE.width * 3.4, POLE.width * 1.1);
	g.fillStyle(POLE.shade).fillRect(-half, -length, POLE.width, length);
	g.fillStyle(POLE.wood).fillRect(-half + 1, -length, POLE.width - 3, length);
	g.fillStyle(POLE.light).fillRect(-half + 1, -length, 2, length);
	g.fillStyle(POLE.knobEdge).fillCircle(0, -length, POLE.width * 0.95);
	g.fillStyle(POLE.knob).fillCircle(-0.5, -length - 0.5, POLE.width * 0.8);
	g.fillStyle(0xfff0b0, 0.9).fillCircle(
		-POLE.width * 0.3,
		-length - POLE.width * 0.3,
		POLE.width * 0.25,
	);
	return g;
}

/** Points of an edge sampled along x from `from` to `to`. */
function edge(from: number, to: number, f: (x: number) => number): PMath.Vector2[] {
	return Array.from({ length: SAMPLES + 1 }, (_, i) => {
		const x = from + ((to - from) * i) / SAMPLES;
		return new PMath.Vector2(x, f(x));
	});
}

/** The cloth in local space, from the pole at x=0; its edges ripple, with folds, a highlight and a gold hem. */
function drawCloth(scene: Scene, w: number, h: number): GameObjects.Graphics {
	const g = scene.add.graphics();
	const ripple = (x: number) => Math.sin((x / w) * Math.PI * 2) * h * 0.05;
	const upper = (x: number) => h * 0.12 * (x / w) + ripple(x);
	const lower = (x: number) => h - h * 0.12 * (x / w) + ripple(x);
	const notch = new PMath.Vector2(w * NOTCH, h / 2);
	const topHalf = [...edge(0, w, upper), notch, new PMath.Vector2(0, h / 2)];
	const bottomHalf = [new PMath.Vector2(0, h / 2), notch, ...edge(w, 0, lower)];
	const outline = [...edge(0, w, upper), notch, ...edge(w, 0, lower)];

	g.fillStyle(CLOTH.body).fillPoints(outline, true);
	g.fillStyle(CLOTH.lit, 0.5).fillPoints(topHalf, true);
	g.fillStyle(CLOTH.shade, 0.5).fillPoints(bottomHalf, true);
	for (const [from, to] of [
		[0.16, 0.28],
		[0.4, 0.52],
	] as const) {
		const band = [...edge(w * from, w * to, upper), ...edge(w * to, w * from, lower)];
		g.fillStyle(CLOTH.shade, 0.3).fillPoints(band, true);
	}
	const shine = [
		...edge(w * 0.1, w * 0.85, (x) => upper(x) + h * 0.08),
		...edge(w * 0.85, w * 0.1, (x) => upper(x) + h * 0.17),
	];
	g.fillStyle(0xffffff, 0.3).fillPoints(shine, true);
	g.fillStyle(CLOTH.trim).fillRect(0, upper(0), w * 0.05, lower(0) - upper(0));
	g.lineStyle(2, CLOTH.edge).strokePoints(outline, true, true);
	return g;
}

export function placeFlag(
	flag: GameObjects.Container,
	sq: Square,
	top: number,
	onPiece: boolean,
): void {
	const { x, y } = pointOf(sq, top);
	const at = onPiece ? ON_BOARD.rim : ON_BOARD.point;
	flag.setPosition(x + at.x * GRID, y + at.y * GRID);
}
