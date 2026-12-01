import { type HapticStep, Vibration, type VibrationType } from '@zp/nibble/library/platform';
import { Sound } from '@zp/nibble/sound';
import type Phaser from 'phaser';
import { DESIGN_HEIGHT, DESIGN_WIDTH } from '../config/game-config';

/**
 * SFX go through the kit's `Sound`, which honours the Sound toggle and Nibi's audio node quota. `Sound` uses the
 * scene it was `attach`ed to in `create()`; a key not loaded yet is a no-op.
 */
export function playSfx(key: string): void {
	Sound.getInstance().playSfx(key);
}

/** Vibrates on the kit's `VibrationType` scale, honouring the Vibration toggle; a no-op where the web lacks it. */
export function vibrate(type: VibrationType): void {
	Vibration.vibrate(type);
}

/** Several pulses, `intervalMs` apart. */
export function vibratePattern(steps: HapticStep[], intervalMs: number): void {
	Vibration.vibrateWithPattern(steps, intervalMs);
}

/**
 * A background over the design frame and the letterbox around it (the camera zooms on the short side, so the extra
 * space is left and right or above and below). Drawn wider than the frame so no screen shape shows an edge.
 */
export function addBackground(scene: Phaser.Scene, color: number): Phaser.GameObjects.Rectangle {
	const margin = 2000;
	return scene.add
		.rectangle(
			DESIGN_WIDTH / 2,
			DESIGN_HEIGHT / 2,
			DESIGN_WIDTH + margin * 2,
			DESIGN_HEIGHT + margin * 2,
			color,
		)
		.setName('background');
}
