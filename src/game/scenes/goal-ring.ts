import type { GameObjects, Scene } from 'phaser';
import type { Square } from '../logic/xiangqi';
import { GRID, pointOf } from '../view';

/**
 * Just outside the piece's rim, so it covers no character. Red with a gold edge and a slow breath, not the quick
 * pulse of the Hint ring: it marks the goal, it does not say "tap here".
 */
const RING = { radius: 0.53, width: 5, color: 0xd62b1e, edge: 0xe8b23a, edgeWidth: 2 };
const BREATH = { alpha: 0.55, duration: 900 };

/** The goal's ring on `sq`. */
export function drawGoalRing(scene: Scene, sq: Square, top: number): GameObjects.Graphics {
	const g = scene.add.graphics();
	const r = GRID * RING.radius;
	g.lineStyle(RING.width, RING.color).strokeCircle(0, 0, r);
	g.lineStyle(RING.edgeWidth, RING.edge).strokeCircle(0, 0, r + RING.width / 2 + 1);
	placeGoalRing(g, sq, top);
	const breath = scene.tweens.add({
		targets: g,
		...BREATH,
		yoyo: true,
		repeat: -1,
		ease: 'Sine.InOut',
	});
	g.once('destroy', () => breath.remove());
	return g;
}

export function placeGoalRing(ring: GameObjects.Graphics, sq: Square, top: number): void {
	const { x, y } = pointOf(sq, top);
	ring.setPosition(x, y);
}
