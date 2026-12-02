import type { Kind } from '../../../src/game/logic/xiangqi/index.ts';
import { around, type Drill, invader } from '../drills.ts';

type HomeKind = 'elephant' | 'advisor' | 'general';

/** A home piece takes an invader, starting within `reach` of it. */
export const home = (mover: HomeKind, reach: number): Drill => ({
	goal: 'capture',
	mover,
	target: invader(mover),
	from: around(reach),
});

/** A home piece and a partner share the work; the General is always on the board, so it is never an extra. */
export const team = (kind: HomeKind, partner: Kind = 'chariot'): Drill => ({
	goal: 'capture',
	uses: [kind, partner],
	extra: kind === 'general' ? [partner] : [kind, partner],
	target: invader(kind),
	extraNear: 3,
	walls: [1, 1],
});
