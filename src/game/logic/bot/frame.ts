/** Time a frame may spend on the bot or the hint search; the node budget, not time, picks the move. */
const THINK_MS_PER_FRAME = 6;
/** Nodes between two looks at the clock. */
const CHUNK_NODES = 20;

/** Steps `run` in small chunks until it gives its result or `ms` has passed on `now`. */
export function stepFor<T>(
	run: { step(maxNodes: number): T | null },
	ms = THINK_MS_PER_FRAME,
	now: () => number = () => performance.now(),
): T | null {
	const end = now() + ms;
	for (;;) {
		const result = run.step(CHUNK_NODES);
		if (result || now() >= end) return result;
	}
}
