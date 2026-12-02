import type { Goal, Level } from '../../config';
import { type Capture, goalMet } from '../goal';
import {
	applyMove,
	type Move,
	type MoveKey,
	moveKey,
	outcome,
	type Position,
	parseFen,
} from '../xiangqi';

export const REVIVE_MOVES = 2;

interface Snapshot {
	readonly position: Position;
	readonly movesLeft: number;
	readonly history: readonly MoveKey[];
	readonly captures: readonly Capture[];
	readonly lastMove: Move | null;
	/** The level's goal; a capture goal's square follows the marked piece when black moves it. */
	readonly goal: Goal;
}

export interface RoundState extends Snapshot {
	readonly level: Level;
	/** Red moves played, undone ones excluded. */
	readonly redMoves: number;
	readonly undo: readonly Snapshot[];
	readonly hintUsed: boolean;
	/** The bot and the Hint play from `seed + history.length`; a full game draws a new one per game. */
	readonly seed: number;
}

/** How the round stands: won, red out of moves, red with no legal move, or still on. */
export type Verdict = 'won' | 'outOfMoves' | 'mated' | null;

export function startRound(level: Level, seed = level.id): RoundState {
	return {
		level,
		position: parseFen(level.fen),
		movesLeft: level.moveLimit,
		history: [],
		captures: [],
		lastMove: null,
		goal: level.goal,
		redMoves: 0,
		undo: [],
		hintUsed: false,
		seed,
	};
}

/** Plays a legal `move` for the side to move. A red move costs one move and can be undone. */
export function playMove(state: RoundState, move: Move): RoundState {
	const red = state.position.turn === 'red';
	const { position, captured } = applyMove(state.position, move);
	const captures =
		red && captured ? [...state.captures, { piece: captured, square: move.to }] : state.captures;
	return {
		...state,
		position,
		captures,
		lastMove: move,
		goal: followTarget(state.goal, move),
		history: [...state.history, moveKey(move)],
		movesLeft: red ? state.movesLeft - 1 : state.movesLeft,
		redMoves: red ? state.redMoves + 1 : state.redMoves,
		undo: red ? [...state.undo, snapshot(state)] : state.undo,
	};
}

export const followTarget = (goal: Goal, { from, to }: Move): Goal =>
	goal.type === 'capture' && goal.square === from ? { ...goal, square: to } : goal;

function snapshot({
	position,
	movesLeft,
	history,
	captures,
	lastMove,
	goal,
}: RoundState): Snapshot {
	return { position, movesLeft, history, captures, lastMove, goal };
}

/** Takes back the last red move and any black reply to it; the moves it cost come back. */
export function undo(state: RoundState): RoundState {
	const last = state.undo.at(-1);
	if (!last) return state;
	return { ...state, ...last, redMoves: state.redMoves - 1, undo: state.undo.slice(0, -1) };
}

export function verdict(state: RoundState): Verdict {
	const { goal, position, lastMove, captures } = state;
	if (goalMet(goal, position, lastMove, captures)) return 'won';
	// A side with no legal move loses in Xiangqi.
	if (outcome(position)) return position.turn === 'black' ? 'won' : 'mated';
	return state.movesLeft <= 0 && position.turn === 'black' ? 'outOfMoves' : null;
}

export function revive(state: RoundState): RoundState {
	return { ...state, movesLeft: state.movesLeft + REVIVE_MOVES };
}

export function markHintUsed(state: RoundState): RoundState {
	return { ...state, hintUsed: true };
}

/** 3: solved in the fewest moves with no hint; 2: no hint; 1: otherwise. */
export function stars(state: RoundState): 1 | 2 | 3 {
	if (state.hintUsed) return 1;
	return state.redMoves <= state.level.minMoves ? 3 : 2;
}
