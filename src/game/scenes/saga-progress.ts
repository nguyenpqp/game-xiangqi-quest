import type { GameContext, Progress } from '@zp/nibble';

/**
 * The saga's Progress. Bare `ctx.progress` reads the mode of the last round begun, which after a full game vs the bot
 * is the bot's: every read of the saga outside its own rounds goes through here.
 */
export const sagaProgress = (ctx: Pick<GameContext, 'progress'>): Progress =>
	ctx.progress.of(undefined);
