import { endgameStrength, matchRung, TOP_RUNG, TOP_STRENGTH, versusBot } from '../../config';
import { type BotRun, endgameBot, endgameSeed, matchBot, type Replies, repliesAt } from '../bot';
import { playMove, type RoundState, verdict } from '../round-state';
import {
	applyMove,
	attackedBy,
	legalMoves,
	type Move,
	type Position,
	parseMoveKey,
} from '../xiangqi';

/** Nodes the off-line search may visit before it settles for the safest move. */
const HINT_BUDGET = 3_000;
/** Red moves deep the off-line search looks for a win. */
const HINT_DEPTH = 2;

export const standsAttacked = (position: Position, move: Move): boolean =>
	attackedBy(applyMove(position, move).position, 'black').has(move.to);

/** The next solution move while the round still follows the solution, red to move. */
function solutionMove({ level, history, position }: RoundState): Move | null {
	const key = level.solution[history.length];
	if (position.turn !== 'red' || key === undefined) return null;
	return history.every((k, i) => k === level.solution[i]) ? parseMoveKey(key) : null;
}

/**
 * The move to hint at, red to move, found a few nodes per `step` as the bot's move is: the solution's next move on the
 * line; off it, a move that meets the goal within `HINT_DEPTH` red moves against every reply the bot may play, found
 * by a bounded search; failing that, the first safe capture, else the first safe move. An endgame has no solution to
 * follow: its hint is the strongest endgame bot's move for red, the engine its bank was proven with; a full game's,
 * the strongest full-game bot's move.
 */
export function startHint(state: RoundState): BotRun {
	const { level, position, history, trail } = state;
	if (endgameStrength(level))
		return endgameBot(position, TOP_STRENGTH, endgameSeed(level.fen, history.length));
	if (matchRung(level)) return matchBot(position, TOP_RUNG, state.seed + history.length, trail);
	const onLine = solutionMove(state);
	if (onLine) return { nodes: 0, step: () => onLine };
	const search = winning(state, repliesAt(level.id));
	let result: Move | null = null;
	const run = {
		nodes: 0,
		step(maxNodes: number): Move | null {
			const stop = run.nodes + maxNodes;
			while (!result && run.nodes < stop) {
				const next = search.next();
				run.nodes++;
				if (next.done || run.nodes >= HINT_BUDGET) result = next.value ?? fallback(state);
			}
			return result;
		},
	};
	return run;
}

/** Nodes the off-track check may visit before it gives up and says nothing. */
const TRACK_BUDGET = 30_000;
/** Moves left above which a proof of no win never fits the budget, so the check does not start. */
const TRACK_MAX_MOVES = 3;

/** `win`: red can still force the goal in the moves left; `noWin`: proven it cannot; `unknown`: too deep to tell. */
export type Track = 'win' | 'noWin' | 'unknown';

/**
 * Whether red, to move, can still force the goal within the moves left against every reply the bot may play, found
 * a few nodes per `step`. A round still on the solution line is `win` at once. A round vs the bot is `unknown`: its
 * bot is no perfect defender, so a proof against every reply would call lost a round the player can still win, and
 * on a full board the proof never fits the budget.
 */
export function startTrackCheck(state: RoundState): { step(maxNodes: number): Track | null } {
	if (versusBot(state.level)) return { step: () => 'unknown' };
	if (solutionMove(state)) return { step: () => 'win' };
	if (state.movesLeft > TRACK_MAX_MOVES) return { step: () => 'unknown' };
	const search = firstWin(state, state.movesLeft, repliesAt(state.level.id));
	let nodes = 0;
	let result: Track | null = null;
	return {
		step(maxNodes: number): Track | null {
			const stop = nodes + maxNodes;
			while (!result && nodes < stop) {
				const next = search.next();
				nodes++;
				if (next.done) result = next.value ? 'win' : 'noWin';
				else if (nodes >= TRACK_BUDGET) result = 'unknown';
			}
			return result;
		},
	};
}

/** Yields once per node; returns the winning red move at the shallowest depth, or null when none is proven. */
function* winning(state: RoundState, replies: Replies): Generator<void, Move | null> {
	for (let depth = 1; depth <= Math.min(HINT_DEPTH, state.movesLeft); depth++) {
		const move = yield* firstWin(state, depth, replies);
		if (move) return move;
	}
	return null;
}

function* firstWin(
	state: RoundState,
	depth: number,
	replies: Replies,
): Generator<void, Move | null> {
	for (const move of legalMoves(state.position)) {
		if (yield* wins(playMove(state, move), depth, replies)) return move;
	}
	return null;
}

/** After a red move: the goal is met, or red meets it within `depth - 1` more moves against each of `replies`. */
function* wins(state: RoundState, depth: number, replies: Replies): Generator<void, boolean> {
	yield;
	const v = verdict(state);
	if (v !== null || depth <= 1) return v === 'won';
	for (const reply of replies(state.position)) {
		yield;
		if (!(yield* firstWin(playMove(state, reply), depth - 1, replies))) return false;
	}
	return true;
}

function fallback(state: RoundState): Move {
	const { position } = state;
	const moves = legalMoves(position);
	// A move that leaves black held fails the round at once: the last choice.
	const open = moves.filter((m) => verdict(playMove(state, m)) !== 'held');
	const safe = open.filter((m) => !standsAttacked(position, m));
	const capture = safe.find((m) => position.board[m.to] !== null);
	return capture ?? safe[0] ?? open[0] ?? (moves[0] as Move);
}
