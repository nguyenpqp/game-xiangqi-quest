import { reduceMotion } from '@zp/nibble/library/ui';
import type { GameObjects, Scene } from 'phaser';
import { pressSpring, wirePress } from './press-fx';

const DUST = {
	count: 6,
	radius: 5,
	spread: 0.45,
	rise: 14,
	ms: 320,
	color: 0x5c4a3a,
	alpha: 0.55,
} as const;
/** Over every node, under the labels' box only by draw order. */
const DUST_DEPTH = 2.5;

/** What a tap on a stone hands the map: the part that moves, and the dust it kicks up. */
export interface StoneTap {
	readonly body: GameObjects.Container;
	puff(): void;
}

/**
 * Makes a node's stone pressable: `parts` (the face first) squash into the ground at `ground` (y in `root`) under the
 * finger, while a zone of the face's size, which never scales, takes the tap and carries `name`.
 */
export function pressableStone(
	scene: Scene,
	root: GameObjects.Container,
	parts: readonly GameObjects.GameObject[],
	ground: number,
	name: string,
	onTap: (tap: StoneTap) => void,
): void {
	const face = parts[0] as GameObjects.Image;
	const body = scene.add.container(0, ground);
	for (const part of parts) {
		body.add(part);
		(part as GameObjects.Image).y -= ground;
	}
	const hit = scene.add
		.zone(0, 0, face.displayWidth, face.displayHeight)
		.setName(name)
		.setInteractive();
	root.add([body, hit]);
	wirePress(scene, hit, pressSpring(scene, body, 'squash'));
	const puff = () =>
		dust(scene, root.x, root.y + ground * root.scale, face.displayWidth * root.scale);
	hit.on('pointerup', () => onTap({ body, puff }));
}

/** A few specks of dust that spread along the ground from under the stone and fade. */
function dust(scene: Scene, x: number, y: number, width: number): void {
	if (reduceMotion()) return;
	for (let i = 0; i < DUST.count; i++) {
		const side = i % 2 === 0 ? -1 : 1;
		const reach = width * DUST.spread * (0.6 + Math.random() * 0.4);
		const speck = scene.add
			.circle(
				x + side * width * 0.2,
				y,
				DUST.radius * (0.7 + Math.random() * 0.6),
				DUST.color,
				DUST.alpha,
			)
			.setDepth(DUST_DEPTH);
		scene.tweens.add({
			targets: speck,
			x: x + side * reach,
			y: y - DUST.rise * Math.random(),
			alpha: 0,
			scale: 1.6,
			duration: DUST.ms,
			ease: 'Quad.Out',
			onComplete: () => speck.destroy(),
		});
	}
}
