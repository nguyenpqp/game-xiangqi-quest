/**
 * The x of a line of `width` centred on `centre` where it fits, shifted inside `left`..`right` where it does not:
 * the Boss line keeps its centre in English and moves right of a long star count in other Langs.
 */
export function lineCentre(width: number, centre: number, left: number, right: number): number {
	return Math.min(Math.max(centre, left + width / 2), right - width / 2);
}
