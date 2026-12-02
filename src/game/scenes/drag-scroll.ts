import type { Input, Scene } from 'phaser';
import { TOUCH_FX } from '../config';

/** Share of the scroll speed kept each frame after the finger lifts, and the speed below which it stops. */
const FRICTION = 0.92;
const MIN_SPEED = 0.1;

/**
 * A vertical drag on the whole scene that coasts after the finger lifts; the wheel scrolls too. `by` gets each step
 * in design pixels. `dragged` tells a tap from the end of a drag. The scene calls `update` every frame.
 */
export class DragScroll {
	dragged = false;
	private downAt: number | null = null;
	private speed = 0;
	private readonly scene: Scene;
	private readonly by: (dy: number) => void;

	constructor(scene: Scene, by: (dy: number) => void) {
		this.scene = scene;
		this.by = by;
		const input = scene.input;
		input.on('pointerdown', (p: Input.Pointer) => {
			this.downAt = p.y;
			this.dragged = false;
			this.speed = 0;
		});
		input.on('pointermove', (p: Input.Pointer) => this.drag(p));
		input.on('pointerup', () => {
			this.downAt = null;
		});
		input.on('wheel', (_p: Input.Pointer, _o: unknown, _x: number, dy: number) => by(dy));
	}

	update(): void {
		if (this.downAt !== null || Math.abs(this.speed) < MIN_SPEED) return;
		this.by(this.speed);
		this.speed *= FRICTION;
	}

	private drag(p: Input.Pointer): void {
		if (this.downAt === null || !p.isDown) return;
		const zoom = this.scene.cameras.main.zoom;
		if (Math.abs(p.y - this.downAt) / zoom > TOUCH_FX.dragSlop) this.dragged = true;
		if (!this.dragged) return;
		this.speed = (p.prevPosition.y - p.y) / zoom;
		this.by(this.speed);
	}
}
