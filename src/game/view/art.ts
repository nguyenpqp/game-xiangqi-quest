import type { KitAtlas } from '@zp/nibble/library/platform';
import atlasData from '../atlas/ui.json';
import atlasUrl from '../atlas/ui.png?url';

/** Atlas from `pnpm pack-assets` (source in `art/ui`); frame keys are `ui/<file name>`. */
export const UI_ATLAS: KitAtlas = { key: 'game-atlas/ui', url: atlasUrl, frames: atlasData.frames };

/** Frame of the UI atlas; `add.image(x, y, START_BUTTON)` works like a loose image. */
export const START_BUTTON = 'ui/start-button';

/**
 * The title wordmark, lettered per language: `res/i18n/<code>/title/wordmark.png` (same path in every language,
 * `vi` a lazy group `lang-vi` in `nibi.yml`). One texture key for every language; the kit loads the player's.
 */
export const TITLE_WORDMARK = 'i18n/title/wordmark';
export const TITLE_WORDMARK_PATH = 'title/wordmark.png';
