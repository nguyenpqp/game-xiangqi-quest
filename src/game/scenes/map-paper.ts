import type { GameObjects, Scene } from 'phaser';
import { bakeTexture } from './ambience-textures';

export const PAPER = 0xfff4dc;
const PAPER_EDGE = 0xe6d2a8;
export const RED = 0xb2181e;
/** Text on the paper: ink, and red for headings. */
export const PAPER_INK = '#3b2416';
export const PAPER_RED = '#9b1b14';
const WOOD = 0x7a4a24;
const WOOD_DARK = 0x4a2a12;
const GOLD = 0xe8b23a;
const ROD = 14;
const LANTERN = { width: 30, height: 44 } as const;
const LANTERN_KEY = 'map/lantern';

/** A horizontal paper scroll `w` x `h`, red-framed, between two wooden rods with gold knobs. */
export function paperScroll(scene: Scene, w: number, h: number): string {
	const rodH = h + 16;
	return bakeTexture(scene, `map/scroll-${w}x${h}`, w + ROD * 2, rodH, (g) => {
		const x = ROD;
		const y = (rodH - h) / 2;
		g.fillStyle(0x000000, 0.18).fillRect(x + 4, y + 5, w, h);
		g.fillStyle(PAPER_EDGE).fillRect(x, y, w, h);
		g.fillStyle(PAPER).fillRect(x + 3, y + 3, w - 6, h - 6);
		g.lineStyle(3, RED).strokeRect(x + 9, y + 9, w - 18, h - 18);
		g.lineStyle(1, RED, 0.6).strokeRect(x + 14, y + 14, w - 28, h - 28);
		for (const rx of [ROD / 2 + 1, w + ROD * 1.5 - 1]) {
			g.fillStyle(WOOD_DARK).fillRoundedRect(rx - ROD / 2, 4, ROD, rodH - 8, ROD / 2);
			g.fillStyle(WOOD).fillRoundedRect(rx - ROD / 2 + 2, 4, ROD - 5, rodH - 8, ROD / 2 - 2);
			g.fillStyle(GOLD)
				.fillCircle(rx, 5, ROD / 2)
				.fillCircle(rx, rodH - 5, ROD / 2);
		}
	});
}

/** A red paper lantern with gold caps and a tassel; its origin sits at its hook, so it sways from there. */
export function lantern(scene: Scene, x: number, y: number): GameObjects.Image {
	const { width: w, height: h } = LANTERN;
	const key = bakeTexture(scene, LANTERN_KEY, w, h, (g) => {
		g.fillStyle(WOOD_DARK).fillRect(w / 2 - 1, 0, 2, 6);
		g.fillStyle(GOLD).fillRect(w * 0.3, 5, w * 0.4, 4);
		g.fillStyle(RED).fillEllipse(w / 2, 20, w, 24);
		g.fillStyle(0xff6a4a, 0.55).fillEllipse(w / 2 - 3, 17, w * 0.45, 14);
		g.lineStyle(1, 0x6e0f08, 0.6);
		for (const k of [0.35, 0.7]) g.strokeEllipse(w / 2, 20, w * k, 24);
		g.fillStyle(GOLD).fillRect(w * 0.3, 31, w * 0.4, 4);
		g.fillStyle(RED).fillRect(w / 2 - 2, 35, 4, h - 35);
	});
	return scene.add.image(x, y, key).setOrigin(0.5, 0);
}

const ROLL = { width: 120, height: 64, key: 'map/rolled-scroll' } as const;

/** A rolled-up paper scroll on a wooden rod with gold knobs, tied with a red ribbon whose tails hang below. */
export function rolledScroll(scene: Scene, x: number, y: number): GameObjects.Image {
	const { width: w, height: h } = ROLL;
	const top = 8;
	const roll = 34;
	const left = 14;
	const right = w - 14;
	const key = bakeTexture(scene, ROLL.key, w, h, (g) => {
		g.fillStyle(0x000000, 0.18).fillEllipse(w / 2, top + roll + 6, w - 20, 10);
		g.fillStyle(WOOD_DARK).fillRoundedRect(3, top + roll / 2 - 4, w - 6, 8, 4);
		g.fillStyle(GOLD)
			.fillCircle(6, top + roll / 2, 6)
			.fillCircle(w - 6, top + roll / 2, 6);
		g.fillStyle(PAPER_EDGE).fillRect(left, top, right - left, roll);
		g.fillStyle(PAPER).fillRect(left, top + 4, right - left, roll * 0.45);
		g.fillStyle(0xffffff, 0.5).fillRect(left, top + 7, right - left, 4);
		g.fillStyle(0xc9b083, 0.6).fillRect(left, top + roll - 8, right - left, 8);
		for (const end of [left, right]) {
			g.fillStyle(0xd9c294).fillEllipse(end, top + roll / 2, 12, roll);
			g.lineStyle(1.5, WOOD, 0.7).strokeEllipse(end, top + roll / 2, 7, roll * 0.6);
			g.fillStyle(WOOD_DARK).fillCircle(end, top + roll / 2, 3);
		}
		const mid = w / 2;
		g.fillStyle(RED).fillRect(mid - 6, top - 1, 12, roll + 2);
		g.fillStyle(0xff6a4a, 0.5).fillRect(mid - 6, top + 3, 12, 5);
		g.fillStyle(RED)
			.fillTriangle(mid - 2, top + roll - 2, mid - 14, h - 2, mid - 4, h - 6)
			.fillTriangle(mid + 2, top + roll - 2, mid + 14, h - 2, mid + 4, h - 6);
		g.fillStyle(0x8e1015).fillCircle(mid, top + roll / 2 + 2, 6);
		g.fillStyle(GOLD).fillCircle(mid, top + roll / 2 + 2, 2.5);
	});
	return scene.add.image(x, y, key);
}

/** Rocks `image` gently about its origin, forever. */
export function sway(scene: Scene, image: GameObjects.Image, degrees: number, delay: number): void {
	scene.tweens.add({
		targets: image.setAngle(-degrees),
		angle: degrees,
		duration: 1600,
		delay,
		yoyo: true,
		repeat: -1,
		ease: 'Sine.InOut',
	});
}
