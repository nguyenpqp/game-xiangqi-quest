import type { KitAtlas } from '@zp/nibble/library/platform';
import piecesData from '../atlas/pieces.json';
import piecesUrl from '../atlas/pieces.png?url';
import uiData from '../atlas/ui.json';
import uiUrl from '../atlas/ui.png?url';

/** Atlases from `pnpm pack-assets` (sources in `art/ui`, `art/pieces`); frame keys are `<group>/<file name>`. */
export const UI_ATLAS: KitAtlas = { key: 'game-atlas/ui', url: uiUrl, frames: uiData.frames };
export const PIECES_ATLAS: KitAtlas = {
	key: 'game-atlas/pieces',
	url: piecesUrl,
	frames: piecesData.frames,
};

/** Loose images under `res/`, loaded by the kit's Boot scene. */
export const BOARD_IMAGE = { key: 'img/board', url: 'img/board.png' } as const;
export const BG_IMAGE = { key: 'img/bg', url: 'img/bg.png' } as const;
/** The level map's painted background, 480x700, tiled vertically. */
export const MAP_BG_IMAGE = { key: 'img/map-bg', url: 'img/map-bg.png' } as const;

export const MARKER_TARGET = 'ui/marker-target';

/**
 * The title wordmark, lettered per language: `res/i18n/<code>/title/wordmark.png` (same path in every language,
 * `vi` a lazy group `lang-vi` in `nibi.yml`). One texture key for every language; the kit loads the player's.
 */
export const TITLE_WORDMARK = 'i18n/title/wordmark';
export const TITLE_WORDMARK_PATH = 'title/wordmark.png';
