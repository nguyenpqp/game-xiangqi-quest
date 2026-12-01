import type { Move } from '../xiangqi';
import type { BotRun } from './search';

/** Time a frame may spend on the bot or the hint search; the node budget, not time, picks the move. */
const THINK_MS_PER_FRAME = 6;
/** Nodes between two looks at the clock. */
const CHUNK_NODES = 20;

/** Steps `run` in small chunks until it gives its move or `ms` has passed on `now`. */
export function stepFor(
	run: BotRun,
	ms = THINK_MS_PER_FRAME,
	now: () => number = () => performance.now(),
): Move | null {
	const end = now() + ms;
	for (;;) {
		const move = run.step(CHUNK_NODES);
		if (move || now() >= end) return move;
	}
}
