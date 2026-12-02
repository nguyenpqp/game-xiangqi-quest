import { defineGame } from '@zp/nibble';
import { phaserUi } from '@zp/nibble/phaser';
import { CHAPTER_SCENES, GAME_MODE, GAME_SLUG, sceneOf } from './game/config';
import { t } from './game/i18n';
import { boosters, profile } from './game/persistence';
import { BoardScene, devLevel, MapScene, OpeningScene, RulebookScene, result } from './game/scenes';
import {
	AUDIO,
	BOARD_IMAGE,
	FX_ATLAS,
	hud,
	MAP_BG_IMAGE,
	PIECES_ATLAS,
	regionImage,
	sceneImage,
	UI_ATLAS,
} from './game/view';

export default defineGame({
	gameSlug: GAME_SLUG,
	mode: GAME_MODE,
	strings: t,
	ui: phaserUi({
		// The kit's Boot scene shows the loading screen, loads these and starts the first scene of `start`.
		boot: {
			atlases: [UI_ATLAS, PIECES_ATLAS, FX_ATLAS],
			images: [
				BOARD_IMAGE,
				sceneImage(sceneOf(1).image),
				MAP_BG_IMAGE,
				...CHAPTER_SCENES.map((s) => regionImage(s.image)),
			],
			audio: AUDIO,
			opening: () => ({ level: devLevel() }),
		},
		hud,
		result,
	}),
	start: (ctx) => ({
		backgroundColor: '#1b2433',
		scene: [new OpeningScene(ctx), new MapScene(ctx), new BoardScene(ctx), new RulebookScene(ctx)],
	}),
	save: profile,
	boosters,
});
