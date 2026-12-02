/** How long one tip stays up, in ms of play (paused time does not count). */
export const TIP_HOLD_MS = 3_000;

/**
 * The tips waiting to show, one at a time for `TIP_HOLD_MS` each. A tip already up or waiting is not added again; an
 * `urgent` one (the answer to a tap) replaces the one up now and keeps the rest waiting.
 */
export class TipQueue<Tip> {
	private shown: { tip: Tip; left: number } | null = null;
	private waiting: Tip[] = [];

	get current(): Tip | null {
		return this.shown?.tip ?? null;
	}

	say(tip: Tip, urgent = false): void {
		if (this.shown && same(this.shown.tip, tip)) {
			this.shown.left = TIP_HOLD_MS;
			return;
		}
		if (urgent || !this.shown) {
			this.waiting = this.waiting.filter((t) => !same(t, tip));
			this.shown = { tip, left: TIP_HOLD_MS };
		} else if (!this.waiting.some((t) => same(t, tip))) this.waiting.push(tip);
	}

	/** `ms` of play passed; true when the tip up changed. */
	tick(ms: number): boolean {
		if (!this.shown) return false;
		this.shown.left -= ms;
		if (this.shown.left > 0) return false;
		const next = this.waiting.shift();
		this.shown = next ? { tip: next, left: TIP_HOLD_MS } : null;
		return true;
	}

	clear(): void {
		this.shown = null;
		this.waiting = [];
	}
}

/** Tips are small plain objects: two with the same fields are the same tip. */
const same = <Tip>(a: Tip, b: Tip): boolean => JSON.stringify(a) === JSON.stringify(b);
