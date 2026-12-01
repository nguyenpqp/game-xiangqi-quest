import type { PhaserBoot } from '@zp/nibble/phaser';

/**
 * Sound effects under `res/`, queued by the kit once the loading screen lifts (`boot.audio`), never at boot. A string
 * `'sfx/tap'` loads `res/sfx/tap.mp3` under key `sfx/tap`; `{ key, url }` takes any other file. `Sound.playSfx` skips
 * keys not in yet, so an early sound is just silent. Music goes in `bgm: { path, group? }`, which the kit streams:
 * the `Sound` doc comments in node_modules/@zp/nibble/src/sound/sound.ts.
 */
export const AUDIO: NonNullable<PhaserBoot['audio']> = { files: [] };
