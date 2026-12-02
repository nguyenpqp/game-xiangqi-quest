import type { Theme } from '../../src/game/config/index.ts';
import { fileOf, rankOf } from '../../src/game/logic/xiangqi/index.ts';
import { pinnedByGeneral } from './drills.ts';
import { attacksOf, redKinds } from './geometry.ts';
import { needs, only, type Proof, startOf, targetOf, teamsUp, uses } from './proof-kit.ts';

/** The Soldier, Elephant, Advisor and General chapters' themes. */
export const HOME_PROOFS: Partial<Record<Theme, Proof>> = {
	'soldier.press': (l) => {
		const g = targetOf(l);
		const inPalace = fileOf(g) >= 3 && fileOf(g) <= 5 && rankOf(g) <= 2;
		return l.goal.type === 'reach' && inPalace && only(l, 'soldier');
	},
	'soldier.withChariot': uses('soldier', 'chariot'),
	// The target is an invader on red's side that attacks a red piece.
	'elephant.guard': (l) => {
		const board = startOf(l).board;
		const t = targetOf(l);
		const threat = attacksOf(board, t).some((sq) => board[sq]?.side === 'red');
		return rankOf(t) >= 5 && threat && only(l, 'elephant');
	},
	'elephant.combine': teamsUp('elephant'),
	'advisor.combine': teamsUp('advisor'),
	// Red cannot win without the Advisor: a spare Horse or Cannon move does not skip the lesson.
	'advisor.withHorse': needs('advisor'),
	'advisor.withCannon': needs('advisor'),
	'advisor.guards': (l) => needs('advisor')(l) && needs('elephant')(l),
	'general.pin': (l) =>
		pinnedByGeneral({ position: startOf(l), goal: l.goal, at: [] }) && !redKinds(l).has('general'),
	'general.combine': teamsUp('general'),
};
