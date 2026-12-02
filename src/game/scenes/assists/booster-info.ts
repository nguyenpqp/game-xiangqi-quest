import type { BoosterState, IntroCard } from '@zp/nibble';
import { t } from '../../i18n';
import { boosters } from '../../persistence';

export const BOOSTER_IDS = ['hint', 'undo', 'scan'] as const;
export type BoosterId = (typeof BOOSTER_IDS)[number];

/** The boosters open on level `id`: a locked one has no button at all until its level. */
export const unlockedBoosters = (id: number): BoosterId[] =>
	BOOSTER_IDS.filter((booster) => {
		const at = boosters.items[booster].unlockAt ?? 0;
		return typeof at === 'number' && id >= at;
	});

/** The card that tells what a booster does and how to use it; a locked one also names its unlock level. */
export function boosterCard(id: BoosterId, state: BoosterState): IntroCard {
	const info = `booster.${id}.info` as const;
	const lockedAt = state.kind === 'locked' ? state.level : undefined;
	return {
		id: info,
		title: `booster.${id}.name`,
		text:
			lockedAt === undefined
				? info
				: { key: 'booster.lockedInfo', params: { info: t(info), level: lockedAt } },
		art: `ui/booster-${id}`,
		repeat: true,
	};
}
