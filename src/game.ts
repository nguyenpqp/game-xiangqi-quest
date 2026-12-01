import { defineGame } from '@zp/nibble';
import { phaserUi } from '@zp/nibble/phaser';
import { GAME_MODE, GAME_SLUG } from './game/config/game-config';
import { t } from './game/i18n/index';
import { profile } from './game/persistence/profile';
import { GameScene } from './game/scenes/game-scene';
import { TITLE_WORDMARK, TITLE_WORDMARK_PATH, UI_ATLAS } from './game/view/art';
import { AUDIO } from './game/view/audio';

export default defineGame({
	gameSlug: GAME_SLUG,
	mode: GAME_MODE,
	strings: t,
	ui: phaserUi({
		// The kit's Boot scene shows the loading screen, loads these and starts the first scene of `start`.
		boot: {
			atlases: [UI_ATLAS],
			langArt: { images: [{ key: TITLE_WORDMARK, path: TITLE_WORDMARK_PATH }] },
			audio: AUDIO,
		},
	}),
	start: (ctx) => ({
		backgroundColor: '#1b2433',
		scene: [new GameScene(ctx)],
	}),
	// The game's own data; the kit keeps the best score and the seen ids beside it.
	save: profile,
});
