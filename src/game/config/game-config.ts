/**
 * Design frame. `config/` stays pure (no kit, Phaser or nibi imports) so Vitest can load it under Node;
 * the size must match the kit's `applyHostCamera`: 720x1280, or 1280x720 with `orientation: landscape` in `nibi.yml`.
 */
export const DESIGN_WIDTH = 720;
export const DESIGN_HEIGHT = 1280;

/** The first level with a booster row: levels before it show the board alone, to learn the first moves. */
export const BOOSTER_ROW_FROM_LEVEL = 4;

export const GAME_TITLE = 'Xiangqi Quest';

/** Console game key: leaderboard, metrics and the Settings theme family all hang off it. */
export const GAME_SLUG = 'xiangqiquest';

/** The mode picks which leaderboard receives the score (lowercase, at most 32 characters). */
export const GAME_MODE = 'endless';
