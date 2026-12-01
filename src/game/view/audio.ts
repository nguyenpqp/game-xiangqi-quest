import type { PhaserBoot } from '@zp/nibble/phaser';

/** Sound keys: `tap` is the key the kit plays on its own buttons too, so one tap sounds through the game. */
export const SFX = {
	tap: 'tap',
	move: 'sfx/move',
	capture: 'sfx/capture',
	check: 'sfx/check',
	win: 'sfx/win',
	lose: 'sfx/lose',
	hint: 'sfx/hint',
} as const;

/**
 * Sound effects under `res/sfx/`, queued by the kit once the loading screen lifts; a sound played before its file is
 * in is silent. The music streams from `res/bgm/` and follows the kit's Music toggle.
 */
export const AUDIO: NonNullable<PhaserBoot['audio']> = {
	files: [
		{ key: SFX.tap, url: 'sfx/tap.mp3' },
		SFX.move,
		SFX.capture,
		SFX.check,
		SFX.win,
		SFX.lose,
		SFX.hint,
	],
	bgm: { path: 'bgm/main.mp3' },
};
