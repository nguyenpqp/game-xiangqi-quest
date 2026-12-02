import type { ResultHost } from '@zp/nibble';

/**
 * A won replay of an older level offers a second way on: a jump to the highest open level. The board sets the offer
 * when its round begins, the result's button reads and takes it, and the round's `play` routes it. One round runs at a
 * time, so one offer is enough.
 */
let offer: { readonly level: number; readonly to: number } | null = null;
let taken = false;

/** The highest open level, when at least one level lies between it and the next one; else null. */
export function jumpTarget(won: number, next: number): number | null {
	return won + 1 < next ? next : null;
}

/** A round of `level` begins while `next` is the highest open level. */
export function offerJump(level: number, next: number): void {
	const to = jumpTarget(level, next);
	offer = to === null ? null : { level, to };
	taken = false;
}

/** The level this result's jump button opens, or null when the result has none. */
export function jumpOf<R>(host: ResultHost<R>): number | null {
	return host.outcome === 'cleared' && offer !== null && offer.level === host.level
		? offer.to
		: null;
}

/** The button's tap: the kit's Next closes the result and ends the round, then `routeNext` sends it to the jump. */
export function takeJump<R>(host: ResultHost<R>): void {
	taken = true;
	host.actions.find((a) => a.id === 'next')?.run();
}

/** The level the result's Next opens: the kit's next one, or the jump's when the player took it. */
export function routeNext(next: number): number {
	const to = taken && offer !== null ? offer.to : next;
	taken = false;
	return to;
}
