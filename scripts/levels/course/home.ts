import type { Kind } from '../../../src/game/logic/xiangqi/index.ts';
import { type Drill, invader } from '../drills.ts';

type HomeKind = 'elephant' | 'advisor' | 'general';

/** A home piece and a partner share the work; the General is always on the board, so it is never an extra. */
export const team = (kind: HomeKind, partner: Kind = 'chariot'): Drill => ({
	goal: 'capture',
	uses: [kind, partner],
	extra: kind === 'general' ? [partner] : [kind, partner],
	target: invader(kind),
	extraNear: 3,
	walls: [1, 1],
});
