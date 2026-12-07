import { blackMovesAt, type Goal, type Level, repeatRules, versusBot } from '../../config';
import { repliesAt } from '../bot';
import { type Capture, goalMet } from '../goal';
import {
	allowedMoves,
	applyMove,
	drawnByRepeat,
	type Kind,
	type Move,
	type MoveKey,
	moveKey,
	type Outcome,
	outcome,
	type Position,
	parseFen,
	type Square,
	seenAfter,
	seenAt,
	type Trail,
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
	/** Every position since the start on a round under the repeat rules (`repeatRules`); empty on any other. */
	readonly trail: Trail;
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

/**
 * How the round stands: won, red out of moves, red with no move it may play, a draw by repetition, black held (only
 * a kind that may not move yet has a legal move, and it never moves), or still on.
 */
export type Verdict = 'won' | 'outOfMoves' | 'mated' | 'repeated' | 'held' | null;

export function startRound(level: Level, seed = level.id): RoundState {
	const position = parseFen(level.fen);
	return {
		level,
		position,
		movesLeft: level.moveLimit,
		history: [],
		captures: [],
		lastMove: null,
		goal: level.goal,
		trail: repeatRules(level) ? [seenAt(position)] : [],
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
		trail: state.trail.length > 0 ? [...state.trail, seenAfter(state.position, move)] : state.trail,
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
	trail,
}: RoundState): Snapshot {
	return { position, movesLeft, history, captures, lastMove, goal, trail };
}

/** Takes back the last red move and any black reply to it; the moves it cost come back. */
export function undo(state: RoundState): RoundState {
	const last = state.undo.at(-1);
	if (!last) return state;
	return { ...state, ...last, redMoves: state.redMoves - 1, undo: state.undo.slice(0, -1) };
}

export function verdict(state: RoundState): Verdict {
	const { goal, position, lastMove, captures, trail } = state;
	if (goalMet(goal, position, lastMove, captures)) return 'won';
	if (drawnByRepeat(trail)) return 'repeated';
	// A side with no move it may play loses in Xiangqi.
	if (stuck(state)) return position.turn === 'black' ? 'won' : 'mated';
	if (blackHeld(state)) return 'held';
	return state.movesLeft <= 0 && position.turn === 'black' ? 'outOfMoves' : null;
}

/** Black is to move on a puzzle or boss and none of the bot's replies (`repliesAt`) is left: no win, the goal is unmet. */
const blackHeld = ({ level, position }: RoundState): boolean =>
	position.turn === 'black' &&
	versusBot(level) === null &&
	holdsStill(position, blackMovesAt(level.id)) &&
	repliesAt(level.id)(position).length === 0;

/** Whether black holds a piece of a kind that may not move yet: only then can black be held. */
export const holdsStill = (position: Position, movers: ReadonlySet<Kind>): boolean =>
	position.board.some((p) => p?.side === 'black' && !movers.has(p.kind));

/**
 * The moves red may play, of the piece on `from` when given: the allowed ones, less those that leave black held, which
 * only a board with a still black kind can. When every move does, all stay, and the round ends as `held`.
 */
export function openMoves(state: RoundState, from?: Square): Move[] {
	const { level, trail, position } = state;
	if (versusBot(level) !== null || !holdsStill(position, blackMovesAt(level.id)))
		return allowedMoves(trail, position, from);
	const replies = repliesAt(level.id);
	// Held needs black without a reply: test that cheap part before the whole verdict.
	const leavesHeld = (m: Move) =>
		replies(applyMove(position, m).position).length === 0 && verdict(playMove(state, m)) === 'held';
	const all = allowedMoves(trail, position);
	const open = all.filter((m) => !leavesHeld(m));
	return (open.length > 0 ? open : all).filter((m) => from === undefined || m.from === from);
}

/** Why the side to move has no move it may play: mate, stalemate, or the repeat rules ban every legal move. */
export function stuck({
	position,
	trail,
}: Pick<RoundState, 'position' | 'trail'>): Outcome | 'banned' | null {
	const end = outcome(position);
	if (end || trail.length === 0) return end;
	return allowedMoves(trail, position).length === 0 ? 'banned' : null;
}

/** On a win, `stuck` unless a goal other than mate was met on the board: then the goal, not black's lack of moves, won. */
export function stuckWin(state: RoundState): Outcome | 'banned' | null {
	const { goal, position, lastMove, captures } = state;
	if (goal.type !== 'mate' && goalMet(goal, position, lastMove, captures)) return null;
	return stuck(state);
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
