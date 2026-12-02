import type { GameObjects, Scene } from 'phaser';
import { bakeTexture } from './ambience-textures';
import { RED } from './map-paper';

const ICON = { key: 'map/match', width: 64, height: 52 } as const;
const PIECE_RADIUS = 19;
const BLACK = 0x2b2622;
const RIM = 0xf6e3bd;
const PULSE = { scale: 1.12, duration: 520 } as const;

/** Two pieces that overlap, red over black, drawn with no glyph: "Play the bot"'s icon. */
export function matchIcon(scene: Scene): string {
	const { width: w, height: h } = ICON;
	return bakeTexture(scene, ICON.key, w, h, (g) => {
		const piece = (x: number, y: number, fill: number) => {
			g.fillStyle(fill).fillCircle(x, y, PIECE_RADIUS);
			g.lineStyle(3, RIM).strokeCircle(x, y, PIECE_RADIUS);
			g.lineStyle(2, RIM, 0.7).strokeCircle(x, y, PIECE_RADIUS - 6);
		};
		piece(w - PIECE_RADIUS - 3, PIECE_RADIUS + 3, BLACK);
		piece(PIECE_RADIUS + 3, h - PIECE_RADIUS - 3, RED);
	});
}

/** Pulses `button` until the returned stop runs: the first look at a button that just opened. */
export function pulse(scene: Scene, button: GameObjects.Container): () => void {
	const tween = scene.tweens.add({
		targets: button,
		scale: PULSE.scale,
		duration: PULSE.duration,
		yoyo: true,
		repeat: -1,
		ease: 'Sine.InOut',
	});
	return () => {
		tween.stop();
		button.setScale(1);
	};
}
