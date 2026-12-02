import type { Level, Strength } from '../../src/game/config/index.ts';
import { startHint } from '../../src/game/logic/assist/index.ts';
import { chooseMoveSync, runToEnd } from '../../src/game/logic/bot/index.ts';
import { playMove, startRound, verdict } from '../../src/game/logic/round-state/index.ts';
import {
	type Kind,
	opponent,
	type Piece,
	type Position,
	parseFen,
	SQUARES,
	toFen,
} from '../../src/game/logic/xiangqi/index.ts';
import { BLACK_HALF, flip, isFairStart, type Placement, place } from './board.ts';
import { FIRST_ENDLESS_ID } from './plan.ts';
import { rngOf, seedOf } from './rng.ts';
import { BudgetExceeded, Solver } from './solver.ts';

/** Starts in the bank; a multiple of 5, so each start keeps the one Strength it was proven at. */
export const ENDGAME_COUNT = 40;
/** Walks of the bank each start is played out on, with the bot seeds the game gives it on each. */
const CYCLES = 3;
/** The fewest and most red moves the hint's engine may need to mate: no puzzle in disguise, no long grind. */
export const MOVES: readonly [number, number] = [5, 14];
const QUICK_MATE = 3;
const BLACK_THREAT = 2;
const SOLVER_BUDGET = 200_000;

/** Red has the edge in each: a Chariot or more over a defence of Advisors and Elephants with one attacker. */
const CLASSES: readonly { red: Kind[]; black: Kind[] }[] = [
	{
		red: ['chariot', 'horse', 'cannon'],
		black: ['advisor', 'advisor', 'elephant', 'elephant', 'horse'],
	},
	{
		red: ['chariot', 'horse', 'soldier', 'soldier'],
		black: ['advisor', 'advisor', 'elephant', 'elephant', 'soldier'],
	},
	{
		red: ['chariot', 'cannon', 'soldier', 'advisor', 'advisor'],
		black: ['advisor', 'advisor', 'elephant', 'cannon'],
	},
	{ red: ['chariot', 'horse', 'advisor'], black: ['advisor', 'advisor', 'elephant'] },
];

/** Endgame `k` of the bank is the k-th even step of the endless walk: 102, 104, ... */
export const idOf = (k: number, cycle = 0): number =>
	FIRST_ENDLESS_ID + 1 + 2 * (k + cycle * ENDGAME_COUNT);
const strengthOf = (k: number): Strength => ((k % 5) + 1) as Strength;
const moveLimitOf = (minMoves: number): number => minMoves + Math.ceil(minMoves / 2);

/**
 * Plays `level` out as a player who taps every Hint would, against the level's bot with the seeds the game gives
 * it; the red moves to mate, or null when red is mated or runs out of `level.moveLimit`.
 */
function playOut(level: Level): number | null {
	let state = startRound(level);
	for (;;) {
		const end = verdict(state);
		if (end) return end === 'won' ? state.redMoves : null;
		const { position, history } = state;
		const move =
			position.turn === 'red'
				? runToEnd(startHint(state))
				: chooseMoveSync(level, position, history, { seed: level.id + history.length });
		state = playMove(state, move);
	}
}

/** The same position with the colours swapped and the board turned, red (once black) to move. */
export function mirror(pos: Position): Position {
	const board: (Piece | null)[] = Array.from({ length: SQUARES }, () => null);
	pos.board.forEach((p, sq) => {
		if (p) board[flip(sq)] = { ...p, side: opponent(p.side) };
	});
	return { board, turn: 'red' };
}

/** True when the side to move can force mate within `n` moves, or the proof does not fit the budget. */
function mateWithin(pos: Position, n: number): boolean {
	try {
		return new Solver({ type: 'mate' }, SOLVER_BUDGET).distance(pos, n) !== null;
	} catch (err) {
		if (err instanceof BudgetExceeded) return true;
		throw err;
	}
}

/** The red moves to mate on each walk of the bank, or the first reason the start fails. */
function proof(fen: string, k: number): number[] | string {
	const start = parseFen(fen);
	if (!isFairStart(start)) return 'not a fair start with red to move';
	if (mateWithin(start, QUICK_MATE)) return `red mates by force within ${QUICK_MATE}: a puzzle`;
	if (mateWithin(mirror(start), BLACK_THREAT))
		return `black would mate within ${BLACK_THREAT} if red stood still`;
	const runs: number[] = [];
	for (let cycle = 0; cycle < CYCLES; cycle++) {
		const [fewest, most] = MOVES;
		const red = playOut({ ...levelOf(k, fen, most), moveLimit: most, id: idOf(k, cycle) });
		if (red === null) return `the hint does not mate within ${most} on walk ${cycle + 1}`;
		if (red < fewest) return `the hint mates in ${red} on walk ${cycle + 1}, under ${fewest}`;
		runs.push(red);
	}
	return runs;
}

function levelOf(k: number, fen: string, minMoves: number): Level {
	return {
		id: idOf(k),
		kind: 'endgame',
		fen,
		goal: { type: 'mate' },
		moveLimit: moveLimitOf(minMoves),
		minMoves,
		bot: strengthOf(k),
		solution: [],
	};
}

/** Attempt `i` at endgame `k`: a random start of a random material class, kept when its proof holds. */
export function attemptEndgame(k: number, i: number): Level | null {
	const rng = rngOf(seedOf(`endgame-${k}-${i}`));
	const { red, black } = rng.pick(CLASSES);
	const pieces: Placement[] = [
		{ side: 'black', kind: 'general' },
		...black.map((kind) => ({ side: 'black' as const, kind })),
		{ side: 'red', kind: 'general' },
		...red.map((kind) => ({
			side: 'red' as const,
			kind,
			...(kind === 'soldier' ? { area: BLACK_HALF } : {}),
		})),
	];
	const placed = place(rng, pieces);
	if (!placed) return null;
	const fen = toFen(placed.position);
	const runs = proof(fen, k);
	return typeof runs === 'string' ? null : levelOf(k, fen, Math.max(...runs));
}

/** What is wrong with bank entry `k`; empty when its proof still holds. */
export function endgameProblems(level: Level, k: number): string[] {
	const expected = levelOf(k, level.fen, level.minMoves);
	const out: string[] = [];
	if (JSON.stringify(level) !== JSON.stringify(expected))
		out.push(`fields differ from the rule: ${JSON.stringify(expected)}`);
	const runs = proof(level.fen, k);
	if (typeof runs === 'string') out.push(runs);
	else if (Math.max(...runs) !== level.minMoves)
		out.push(`the hint needs ${runs.join('/')} moves, minMoves is ${level.minMoves}`);
	return out.map((p) => `endgame ${k} (level ${level.id}): ${p}`);
}
