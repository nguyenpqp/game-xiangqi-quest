import { GameObjects, type Scene } from 'phaser';
import type { Shape } from '../config';

export const ambienceKey = (shape: Shape): string => `ambience/${shape}`;

type Draw = (g: GameObjects.Graphics) => void;

/** Soft edges from stacked translucent fills, since a baked texture takes no gradient. */
function soft(steps: number, fill: (g: GameObjects.Graphics, k: number) => void): Draw {
	return (g) => {
		for (let i = 0; i < steps; i++) {
			g.fillStyle(0xffffff, 1 / steps);
			fill(g, 1 - i / steps);
		}
	};
}

/** White shapes, tinted per motion; width, height, drawing. */
const SHAPES: Record<Shape, readonly [number, number, Draw]> = {
	petal: [20, 14, (g) => g.fillStyle(0xffffff).fillEllipse(10, 7, 20, 13)],
	leaf: [34, 12, (g) => g.fillStyle(0xffffff).fillEllipse(17, 6, 34, 11)],
	flake: [12, 12, (g) => g.fillStyle(0xffffff).fillCircle(6, 6, 5.5)],
	drop: [3, 28, (g) => g.fillStyle(0xffffff).fillRect(0, 0, 3, 28)],
	mist: [256, 96, soft(6, (g, k) => g.fillEllipse(128, 48, 256 * k, 96 * k))],
	glow: [24, 24, soft(5, (g, k) => g.fillCircle(12, 12, 12 * k))],
	bird: [
		26,
		12,
		(g) =>
			g.lineStyle(2.5, 0xffffff).beginPath().moveTo(1, 2).lineTo(13, 10).lineTo(25, 2).strokePath(),
	],
	blade: [10, 80, (g) => g.fillStyle(0xffffff).fillTriangle(0, 80, 10, 80, 6, 0)],
	streak: [220, 4, soft(4, (g, k) => g.fillRect(110 * (1 - k), 0, 220 * k, 4))],
};

/** Draws once into a texture the game keeps across scene restarts; returns its key. */
export function bakeTexture(scene: Scene, key: string, w: number, h: number, draw: Draw): string {
	if (scene.textures.exists(key)) return key;
	const g = new GameObjects.Graphics(scene);
	draw(g);
	scene.textures.addDynamicTexture(key, w, h)?.draw(g).render();
	g.destroy();
	return key;
}

/** Bakes the shapes once per game; Phaser reuses the board scene, and the textures outlive it. */
export function bakeAmbience(scene: Scene): void {
	for (const [shape, [w, h, draw]] of Object.entries(SHAPES) as [Shape, (typeof SHAPES)[Shape]][]) {
		bakeTexture(scene, ambienceKey(shape), w, h, draw);
	}
}
