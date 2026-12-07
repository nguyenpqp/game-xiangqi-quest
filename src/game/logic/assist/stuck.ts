import { type Level, SAGA_SIZE, versusBot } from '../../config';

/** Fails in a row on a play-out before its bot plays one step lower. */
const FAILS_PER_STEP = 2;

/**
 * The stuck rule of a round played out against the bot, which has no stored line to guide: every 2 fails in a row on
 * the level lower its bot one step, down to 1; 2 more fails there make the Hint free. A win clears the fails. The level
 * comes back with the bot it plays now, so the goal card shows it; a puzzle comes back as it is. Endless comes back as it
 * is too: only the saga's rows are proven to mate at every weaker Strength.
 */
export function eased(level: Level, fails: number): { level: Level; freeHint: boolean } {
	const bot = versusBot(level);
	const steps = Math.floor(fails / FAILS_PER_STEP);
	if (bot === null || steps === 0 || level.id > SAGA_SIZE) return { level, freeHint: false };
	return { level: { ...level, bot: Math.max(1, bot - steps) } as Level, freeHint: steps >= bot };
}

/**
 * A round the fail guide leads: one with a stored line, or an endless endgame, which the stuck rule leaves as it is and
 * the endgame Hint guides.
 */
export const guided = (level: Level): boolean =>
	versusBot(level) === null || (level.kind === 'endgame' && level.id > SAGA_SIZE);
