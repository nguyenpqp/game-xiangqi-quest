import type { Goal } from '../../src/game/config/index.ts';
import type { Replies } from '../../src/game/logic/bot/index.ts';
import { followTarget, holdsStill, REVIVE_MOVES } from '../../src/game/logic/round-state/index.ts';
import {
	applyMove,
	type Kind,
	legalMoves,
	type Move,
	outcome,
	type Position,
	toFen,
} from '../../src/game/logic/xiangqi/index.ts';
import { afterRed, BudgetExceeded } from './solver.ts';

/** The most red first moves a level's round may refuse (`openMoves`): one refusal is a hint, many are a maze. */
export const MAX_REFUSED_FIRST = 1;

/** Red's `move`, and whether it leaves black held: to move, not mated or stalemated, with no reply. */
function afterMove(aim: Goal, pos: Position, move: Move, replies: Replies) {
	const { position, met } = afterRed(aim, pos, move);
	const ended = met || outcome(position) !== null;
	const answers = ended ? [] : replies(position);
	return { position, ended, answers, held: !ended && answers.length === 0 };
}

/**
 * The red first moves the round refuses because each leaves black held. Only a board with a still black kind has any,
 * and none when every first move does: the round then keeps them all (`openMoves`), and `reachesHeld` refuses it.
 */
export function refusedFirstMoves(
	start: Position,
	goal: Goal,
	replies: Replies,
	movers: ReadonlySet<Kind>,
): number {
	if (!holdsStill(start, movers)) return 0;
	const moves = legalMoves(start);
	const held = moves.filter((m) => afterMove(goal, start, m, replies).held).length;
	return held < moves.length ? held : 0;
}

/**
 * The red moves past the limit that `reachesHeld` searches: a revive adds REVIVE_MOVES, and a held end on the last
 * of them costs nothing, since the round fails there anyway.
 */
export const HELD_PAST_LIMIT = REVIVE_MOVES - 1;

/**
 * Whether red, within `moves` red moves and against any of `replies`, can reach a position where each of its moves
 * leaves black held. The round refuses such a move while red has another (`openMoves`), so only there does a round
 * end as `held`. A branch stops where the goal is met or the game ends. Like the solver, it gives up past `budget`
 * nodes with BudgetExceeded.
 */
export function reachesHeld(
	start: Position,
	goal: Goal,
	replies: Replies,
	movers: ReadonlySet<Kind>,
	moves: number,
	budget = Number.POSITIVE_INFINITY,
): boolean {
	/** The most red moves left with which a position was searched and no such position found. */
	const cleared = new Map<string, number>();
	let nodes = 0;
	const reaches = (pos: Position, aim: Goal, left: number): boolean => {
		if (left <= 0 || !holdsStill(pos, movers)) return false;
		const key = `${aim.type === 'capture' ? aim.square : ''}|${toFen(pos)}`;
		if ((cleared.get(key) ?? 0) >= left) return false;
		if (++nodes > budget) throw new BudgetExceeded();
		const tries = legalMoves(pos);
		let open = false;
		for (const move of tries) {
			const { position, ended, answers, held } = afterMove(aim, pos, move, replies);
			if (held) continue;
			open = true;
			if (ended || left === 1) continue;
			const next = followTarget(aim, move);
			for (const reply of answers)
				if (reaches(applyMove(position, reply).position, followTarget(next, reply), left - 1))
					return true;
		}
		if (tries.length > 0 && !open) return true;
		cleared.set(key, left);
		return false;
	};
	return reaches(start, goal, moves);
}
