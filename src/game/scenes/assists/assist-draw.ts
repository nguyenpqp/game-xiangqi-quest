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

/** A ring on `sq` that grows and shrinks until destroyed. */
export function pulseRing(
	scene: Phaser.Scene,
	sq: Square,
	top: number,
	color = HINT_COLOR,
): Phaser.GameObjects.Arc {
	const { x, y } = pointOf(sq, top);
	const ring = scene.add
		.circle(x, y, GRID * 0.5)
		.setStrokeStyle(6, color)
		.setDepth(DEPTH.mark);
	scene.tweens.add({ targets: ring, ...PULSE, yoyo: true, repeat: -1 });
	return ring;
}

/** The hint: a ring on the piece and an arrow to its target. */
export function drawArrow(scene: Phaser.Scene, { from, to }: Move, top: number): Marks {
	const a = pointOf(from, top);
	const b = pointOf(to, top);
	const angle = Math.atan2(b.y - a.y, b.x - a.x);
	const head = GRID * 0.32;
	const tip = { x: b.x - Math.cos(angle) * GRID * 0.3, y: b.y - Math.sin(angle) * GRID * 0.3 };
	const line = scene.add
		.line(0, 0, a.x, a.y, tip.x, tip.y, HINT_COLOR, 0.9)
		.setOrigin(0, 0)
		.setLineWidth(10)
		.setDepth(DEPTH.mark);
	const arrowHead = scene.add
		.triangle(tip.x, tip.y, 0, -head / 2, head, 0, 0, head / 2, HINT_COLOR, 0.95)
		.setRotation(angle)
		.setDepth(DEPTH.mark);
	return [pulseRing(scene, from, top), line, arrowHead];
}

/** A red glow under each target where the moved piece would stand attacked. */
export function drawDanger(scene: Phaser.Scene, squares: readonly Square[], top: number): Marks {
	return squares.map((sq) => {
		const { x, y } = pointOf(sq, top);
		return scene.add.circle(x, y, GRID * 0.44, DANGER_COLOR, 0.4).setDepth(DEPTH.marker);
	});
}

/** Scan: an orange ring on each black attacker, a red one on each red piece under attack. */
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
