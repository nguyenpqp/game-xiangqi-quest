import type { BoosterDefinitions } from '@zp/nibble';
import type { Profile } from './profile';

/** Each booster unlocks at its level with 3 free; only the Hint has a shake, which gives 1. */
export const boosters: BoosterDefinitions<undefined, Profile> = {
	items: {
		hint: { start: 0, unlockAt: 5, grantOnUnlock: 3, label: 'booster.hint.gain' },
		undo: { start: 0, unlockAt: 8, grantOnUnlock: 3, shakeCap: 0 },
		scan: { start: 0, unlockAt: 31, grantOnUnlock: 3, shakeCap: 0 },
	},
};
