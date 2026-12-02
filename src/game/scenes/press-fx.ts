import { reduceMotion } from '@zp/nibble/library/ui';
import { type GameObjects, type Input, type Scene, Scenes, type Tweens } from 'phaser';
import { TOUCH_FX } from '../config';

const { press, squash } = TOUCH_FX;
const INK = 0x3b2614;

type Scalable = GameObjects.GameObject & GameObjects.Components.Transform;

/** The press feel of one visual: `down` shrinks it, `up` bounces it back past its size, `cancel` puts it back. */
export interface Spring {
	down(): void;
	up(): void;
	cancel(): void;
}

/**
 * A spring on `visual`, from its scale now. `squash` flattens it on a press as a stone pressed into the ground.
 * A scene pause (a kit dialog) snaps it back, since the release it waits for may never come.
 */
export function pressSpring(
	scene: Scene,
	visual: Scalable,
	look: 'scale' | 'squash' = 'scale',
): Spring {
	const bx = visual.scaleX;
	const by = visual.scaleY;
	const [downX, downY, overX, overY] =
		look === 'squash'
			? [squash.x, squash.y, squash.overX, squash.overY]
			: [press.scale, press.scale, press.over, press.over];
	let tween: Tweens.Tween | null = null;
	const to = (x: number, y: number, duration: number, ease: string, then?: () => void): void => {
		tween?.stop();
		tween = scene.tweens.add({
			targets: visual,
			scaleX: bx * x,
			scaleY: by * y,
			duration,
			ease,
			...(then ? { onComplete: then } : {}),
		});
	};
	const snap = (): void => {
		tween?.stop();
		tween = null;
		visual.setScale(bx, by);
	};
	scene.events.on(Scenes.Events.PAUSE, snap);
	visual.once('destroy', () => scene.events.off(Scenes.Events.PAUSE, snap));
	return {
		down: () => {
			if (!reduceMotion()) to(downX, downY, press.downMs, 'Quad.Out');
		},
		up: () => {
			if (reduceMotion()) return snap();
			to(overX, overY, press.overMs, 'Quad.Out', () => to(1, 1, press.settleMs, 'Back.Out'));
		},
		cancel: () => to(1, 1, press.settleMs, 'Quad.Out'),
	};
}

/**
 * Drives `spring` from taps on `hit`, which must not scale with the visual, so the tap area never shrinks under the
 * finger. A finger that slides off, or travels as a drag, lets go with no bounce.
 */
export function wirePress(scene: Scene, hit: GameObjects.GameObject, spring: Spring): void {
	let from: { x: number; y: number } | null = null;
	// Listens only while held: the map wires dozens of stones, and a drag must not wake them all.
	const move = (p: Input.Pointer): void => {
		if (from === null) return;
		const zoom = scene.cameras.main.zoom;
		if (Math.hypot(p.x - from.x, p.y - from.y) / zoom > TOUCH_FX.dragSlop) end(spring.cancel);
	};
	const end = (then: () => void): void => {
		if (from === null) return;
		from = null;
		scene.input.off('pointermove', move);
		then();
	};
	hit.on('pointerdown', (p: Input.Pointer) => {
		if (from === null) scene.input.on('pointermove', move);
		from = { x: p.x, y: p.y };
		spring.down();
	});
	hit.on('pointerup', () => end(spring.up));
	hit.on('pointerout', () => end(spring.cancel));
}

/** A ring of ink that spreads from (x, y) and fades: a tap that lands on nothing to do. */
export function inkRipple(scene: Scene, x: number, y: number, radius: number, depth: number): void {
	const still = reduceMotion();
	const ring = scene.add
		.circle(x, y, radius)
		.setStrokeStyle(4, INK, 0.7)
		.setDepth(depth)
		.setScale(still ? 1 : 0.35);
	scene.tweens.add({
		targets: ring,
		scale: 1,
		alpha: 0,
		duration: TOUCH_FX.ripple.ms,
		ease: 'Quad.Out',
		onComplete: () => ring.destroy(),
	});
}
