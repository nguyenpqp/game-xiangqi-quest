import type Phaser from 'phaser';
import type { Move, Square } from '../../logic/xiangqi';
import { GRID, pointOf } from '../../view';
import { DEPTH } from '../board-draw';

type Marks = Phaser.GameObjects.GameObject[];

const HINT_COLOR = 0xffc83d;
const DANGER_COLOR = 0xff3b30;
const ATTACKER_COLOR = 0xff8a00;
const PULSE = { scale: 1.15, duration: 520 };

/** A design-px square around a grid point, for a Tutorial hole. */
export function cellRect(sq: Square, top: number) {
	const { x, y } = pointOf(sq, top);
	return { x: x - GRID / 2, y: y - GRID / 2, width: GRID, height: GRID };
}

/** A ring on `sq` that grows and shrinks `repeat` more times (-1: until destroyed), then stays. */
export function pulseRing(
	scene: Phaser.Scene,
	sq: Square,
	top: number,
	color = HINT_COLOR,
	repeat = -1,
): Phaser.GameObjects.Arc {
	const { x, y } = pointOf(sq, top);
	const ring = scene.add
		.circle(x, y, GRID * 0.5)
		.setStrokeStyle(6, color)
		.setDepth(DEPTH.mark);
	scene.tweens.add({ targets: ring, ...PULSE, yoyo: true, repeat });
	return ring;
}

/** The hint arrow's sizes in GRID units: half-widths of the tail, the neck and the head, the head's length. */
const ARROW = { tail: 0.04, neck: 0.09, head: 0.22, headLength: 0.36 } as const;
/** The tip stops this far before the target's centre, at its rim, so the head never covers its character. */
const TIP_BACK = 0.47;
const ARROW_EDGE = 0x8a5a00;

/** The hint arrow as one polygon: a rounded tail on the piece, a tapered shaft and the head in a single outline. */
export function drawArrow(scene: Phaser.Scene, { from, to }: Move, top: number): Marks {
	const a = pointOf(from, top);
	const b = pointOf(to, top);
	const dist = Math.hypot(b.x - a.x, b.y - a.y);
	const ux = (b.x - a.x) / dist;
	const uy = (b.y - a.y) / dist;
	const tip = dist - TIP_BACK * GRID;
	const neck = tip - ARROW.headLength * GRID;
	const tail = ARROW.tail * GRID;
	// One side, tail to tip, as [along the move, across it]; the other side mirrors it.
	const halfOutline: readonly (readonly [number, number])[] = [
		[-tail, 0],
		[-tail * Math.SQRT1_2, tail * Math.SQRT1_2],
		[0, tail],
		[neck, ARROW.neck * GRID],
		[neck, ARROW.head * GRID],
		[tip, 0],
	];
	const outline = [
		...halfOutline,
		...halfOutline
			.slice(1, -1)
			.map(([t, s]) => [t, -s] as const)
			.reverse(),
	];
	const points = outline.map(([t, s]) => ({ x: a.x + ux * t - uy * s, y: a.y + uy * t + ux * s }));
	const arrow = scene.add
		.polygon(0, 0, points, HINT_COLOR, 0.95)
		.setOrigin(0, 0)
		.setStrokeStyle(2, ARROW_EDGE, 0.9)
		.setDepth(DEPTH.mark);
	return [pulseRing(scene, from, top), arrow];
}

export function drawDanger(scene: Phaser.Scene, squares: readonly Square[], top: number): Marks {
	return squares.map((sq) => {
		const { x, y } = pointOf(sq, top);
		return scene.add.circle(x, y, GRID * 0.44, DANGER_COLOR, 0.4).setDepth(DEPTH.marker);
	});
}

export function drawScan(
	scene: Phaser.Scene,
	{ attackers, threatened }: { attackers: readonly Square[]; threatened: readonly Square[] },
	top: number,
): Marks {
	return [
		...attackers.map((sq) => pulseRing(scene, sq, top, ATTACKER_COLOR)),
		...threatened.map((sq) => pulseRing(scene, sq, top, DANGER_COLOR)),
	];
}

export const destroy = (marks: readonly Phaser.GameObjects.GameObject[]): void => {
	for (const mark of marks) mark.destroy();
};
