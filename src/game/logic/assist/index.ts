import {
	BOOSTER_ROW_FROM_LEVEL,
	boosterLessonAt,
	chapterOn,
	isShowRow,
	type Level,
} from '../../config';
import { type RoundState, undo } from '../round-state';
import { attackedBy, type Move, type Position, type Square } from '../xiangqi';
import { standsAttacked } from './hint';
import { guided } from './stuck';

export { checkAnswers } from './check-answers';
export { startHint } from './hint';
export { eased, guided } from './stuck';
export { DANGER_TIP_HOLD_MS, isDangerTip } from './tip-hold';
export { attackedSquares, heldTip, lockedTip, RoundTipRules, type Tip, tapTip } from './tips';

/** The free danger marks end where the Scan booster takes over. */
const DANGER_UNTIL = boosterLessonAt('scan') - 1;
const IDLE_HINT_UNTIL = chapterOn('horse').last;
export const IDLE_HINT_MS = 8_000;
/** Fails in a row on a level before the first move shows, and before every move is guided. */
const SHOW_FIRST_MOVE_AFTER = 2;
const GUIDE_AFTER = 3;

export const showsDanger = (level: Level): boolean => level.id <= DANGER_UNTIL;
export const showsBoosterRow = (level: Level): boolean => level.id >= BOOSTER_ROW_FROM_LEVEL;
export const hasIdleHint = (level: Level): boolean => level.id <= IDLE_HINT_UNTIL;

export type Guidance = 'none' | 'firstMove' | 'everyMove';

/**
 * `lostOnMoves`: the last round of this level ran out of moves, so its retry shows the first move. `show`: a Show row,
 * whose quiet move the goal alone cannot pin down, guides every move from the first try.
 */
export function guidance(failStreak: number, lostOnMoves = false, show = false): Guidance {
	if (show || failStreak >= GUIDE_AFTER) return 'everyMove';
	return failStreak >= SHOW_FIRST_MOVE_AFTER || lostOnMoves ? 'firstMove' : 'none';
}

/** The guide on a try of `level`: none on a round the stuck rule eases instead (`guided`). */
export const failGuide = (level: Level, failStreak: number, lostOnMoves = false): Guidance =>
	guided(level) ? guidance(failStreak, lostOnMoves, isShowRow(level.id)) : 'none';

export function dangerTargets(position: Position, moves: readonly Move[]): Square[] {
	return moves.filter((m) => standsAttacked(position, m)).map((m) => m.to);
}

/** Black pieces that attack a red piece, and red pieces black attacks; pins ignored. */
export function scan(position: Position): { attackers: Square[]; threatened: Square[] } {
	const { board } = position;
	const reds = board.flatMap((p, sq) => (p?.side === 'red' ? [sq] : []));
	const threats = attackedBy(position, 'black');
	const attackers = board.flatMap((p, sq) => {
		if (p?.side !== 'black') return [];
		// Every other black piece turns red: it still blocks the same lines, but only `sq` attacks.
		const alone = board.map((q, i) =>
			q?.side === 'black' && i !== sq ? { ...q, side: 'red' as const } : q,
		);
		const hits = attackedBy({ ...position, board: alone }, 'black');
		return reds.some((r) => hits.has(r)) ? [sq] : [];
	});
	return { attackers, threatened: reds.filter((r) => threats.has(r)) };
}

/** Undo that refunds exactly the one red move it takes back, so moves a revive added stay. */
export function takeBack(state: RoundState): RoundState {
	const back = undo(state);
	return back === state ? state : { ...back, movesLeft: state.movesLeft + 1 };
}
