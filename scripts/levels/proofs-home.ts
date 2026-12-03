import { legalMoves, type Position, rankOf } from '../../src/game/logic/xiangqi/index.ts';
import { pinnedByGeneral } from './drills.ts';
import { attacksOf, redKinds, redPlies } from './geometry.ts';
import { needs, only, type Proof, startOf, targetOf, teamsUp, uses } from './proof-kit.ts';
import type { RecipeKey } from './recipe.ts';

/** Black could take a red piece in `pos`, were it black's turn. */
const blackTakes = (pos: Position): boolean =>
	legalMoves({ ...pos, turn: 'black' }).some((m) => pos.board[m.to]?.side === 'red');

/** The Soldier, Elephant, Advisor and General chapters' rows. */
export const HOME_PROOFS: Partial<Record<RecipeKey, Proof>> = {
	'soldier.withChariot': uses('soldier', 'chariot'),
	// The target is an invader on red's side that attacks a red piece.
	'elephant.guard': (l) => {
		const board = startOf(l).board;
		const t = targetOf(l);
		const threat = attacksOf(board, t).some((sq) => board[sq]?.side === 'red');
		return rankOf(t) >= 5 && threat && only(l, 'elephant');
	},
	// Black can take nothing at the start or after red's first move.
	'familiar:elephant.river': (l) => {
		const first = redPlies(l)[0];
		return !!first && !blackTakes(first.before) && !blackTakes(first.after);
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
