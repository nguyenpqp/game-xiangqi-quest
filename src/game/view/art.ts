import type { KitAtlas } from '@zp/nibble/library/platform';
import fxData from '../atlas/fx.json';
import fxUrl from '../atlas/fx.png?url';
import piecesData from '../atlas/pieces.json';
import piecesUrl from '../atlas/pieces.png?url';
import uiData from '../atlas/ui.json';
import uiUrl from '../atlas/ui.png?url';

/** Atlases from `pnpm pack-assets` (sources in `art/ui`, `art/pieces`, `art/fx`); frame keys are `<group>/<file name>`. */
export const UI_ATLAS: KitAtlas = { key: 'game-atlas/ui', url: uiUrl, frames: uiData.frames };
export const PIECES_ATLAS: KitAtlas = {
	key: 'game-atlas/pieces',
	url: piecesUrl,
	frames: piecesData.frames,
};
export const FX_ATLAS: KitAtlas = { key: 'game-atlas/fx', url: fxUrl, frames: fxData.frames };

export const BOARD_IMAGE = { key: 'img/board', url: 'img/board.png' } as const;
/** The board's painted background of a chapter, `res/img/scenes/<image>.jpg`, 480x840. */
export const sceneImage = (image: string) =>
	({ key: `img/scene/${image}`, url: `img/scenes/${image}.jpg` }) as const;
/** The level map's painted background, 480x700, tiled vertically. */
export const MAP_BG_IMAGE = { key: 'img/map-bg', url: 'img/map-bg.png' } as const;

export const MARKER_TARGET = 'ui/marker-target';
export const FX_INK = 'fx/ink-splash';
export const FX_SEAL = 'fx/seal-win';
