import { holdMs } from './tip-hold';

/**
 * The tips waiting to show, one at a time for `holdMs` each. A tip already up or waiting is not added again; an
 * `urgent` one (the answer to a tap) replaces the one up now and keeps the rest waiting.
 */
export class TipQueue<Tip extends { readonly key: string }> {
	private shown: { tip: Tip; left: number } | null = null;
	private waiting: Tip[] = [];

	get current(): Tip | null {
		return this.shown?.tip ?? null;
	}

	say(tip: Tip, urgent = false): void {
		if (this.shown && same(this.shown.tip, tip)) {
			this.shown.left = holdMs(tip);
			return;
		}
		if (urgent || !this.shown) {
			this.waiting = this.waiting.filter((t) => !same(t, tip));
			this.shown = { tip, left: holdMs(tip) };
		} else if (!this.waiting.some((t) => same(t, tip))) this.waiting.push(tip);
	}

	/** `ms` of play passed; true when the tip up changed. */
	tick(ms: number): boolean {
		if (!this.shown) return false;
		this.shown.left -= ms;
		if (this.shown.left > 0) return false;
		const next = this.waiting.shift();
		this.shown = next ? { tip: next, left: holdMs(next) } : null;
		return true;
	}

	clear(): void {
		this.shown = null;
		this.waiting = [];
	}
}

/** Tips are small plain objects: two with the same fields are the same tip. */
const same = <Tip>(a: Tip, b: Tip): boolean => JSON.stringify(a) === JSON.stringify(b);
