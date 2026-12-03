import type { BoosterDefinitions } from '@zp/nibble';
import { boosterLessonAt } from '../config';
import type { Profile } from './profile';

/** Each booster unlocks on its lesson level with 3 free; only the Hint has a shake, which gives 1. */
export const boosters: BoosterDefinitions<undefined, Profile> = {
	items: {
		hint: {
			start: 0,
			unlockAt: boosterLessonAt('hint'),
			grantOnUnlock: 3,
			label: 'booster.hint.gain',
		},
		undo: { start: 0, unlockAt: boosterLessonAt('undo'), grantOnUnlock: 3, shakeCap: 0 },
		scan: { start: 0, unlockAt: boosterLessonAt('scan'), grantOnUnlock: 3, shakeCap: 0 },
	},
};
