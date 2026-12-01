import { defineGame } from '@zp/nibble';
import { phaserUi } from '@zp/nibble/phaser';
import { GAME_MODE, GAME_SLUG } from './game/config';
import { t } from './game/i18n';
import { boosters, profile } from './game/persistence';
import { BoardScene, devLevel } from './game/scenes';
import {
	AUDIO,
	BG_IMAGE,
	BOARD_IMAGE,
	hud,
	PIECES_ATLAS,
	TITLE_WORDMARK,
	TITLE_WORDMARK_PATH,
	UI_ATLAS,
} from './game/view';

export default defineGame({
	gameSlug: GAME_SLUG,
	mode: GAME_MODE,
	strings: t,
	ui: phaserUi({
		// The kit's Boot scene shows the loading screen, loads these and starts the first scene of `start`.
		boot: {
			atlases: [UI_ATLAS, PIECES_ATLAS],
			images: [BOARD_IMAGE, BG_IMAGE],
			langArt: { images: [{ key: TITLE_WORDMARK, path: TITLE_WORDMARK_PATH }] },
			audio: AUDIO,
			opening: (_scene, { ctx }) => ({ level: devLevel() ?? ctx.progress.next }),
		},
		hud,
	}),
	start: (ctx) => ({
		backgroundColor: '#1b2433',
		scene: [new BoardScene(ctx)],
	}),
	// The game's own data; the kit keeps the best score and the seen ids beside it.
	save: profile,
	boosters,
});
