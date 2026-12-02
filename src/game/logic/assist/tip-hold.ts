/** How long a tip stays up, in ms of play (paused time does not count). */
export const TIP_HOLD_MS = 3_000;

/** A danger tip says the round may be lost, so the player needs time to read it and look at the board. */
export const DANGER_TIP_HOLD_MS = 6_000;

const DANGER_TIP_KEYS: ReadonlySet<string> = new Set([
	'assist.pieceLost',
	'assist.checkTip',
	'assist.checkLocked',
	'assist.cantWin',
	'assist.lastMove',
	'assist.offTrack',
]);

export const isDangerTip = (tip: { readonly key: string }): boolean => DANGER_TIP_KEYS.has(tip.key);

export const holdMs = (tip: { readonly key: string }): number =>
	isDangerTip(tip) ? DANGER_TIP_HOLD_MS : TIP_HOLD_MS;
