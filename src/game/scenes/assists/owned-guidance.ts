import { isWelcome, type Level } from '../../config';
import { BASICS } from './basics';
import { WELCOME_MOVE } from './teach';

/** The Seen ids of the guidance a level owns: each play of that level clears them, so it shows as on the first time. */
export function ownedGuidance(level: Level): string[] {
	return isWelcome(level.id) ? [BASICS, WELCOME_MOVE] : [];
}
