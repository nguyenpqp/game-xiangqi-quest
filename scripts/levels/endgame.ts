import {
	ENDGAME_MOVES,
	type Level,
	type LevelRow,
	movesRange,
	type Strength,
} from '../../src/game/config/index.ts';
import { startHint } from '../../src/game/logic/assist/index.ts';
import { chooseMoveSync, runToEnd } from '../../src/game/logic/bot/index.ts';
import { playMove, startRound, verdict } from '../../src/game/logic/round-state/index.ts';
import {
	type Kind,
	legalMoves,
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

/** Endgame `k` of the bank is served first at the k-th even step of the endless walk: 102, 104, ... */
export const idOf = (k: number): number => FIRST_ENDLESS_ID + 1 + 2 * k;
const moveLimitOf = (minMoves: number): number => minMoves + Math.ceil(minMoves / 2);

/**
 * What an endgame's start must be: its id and Strength, the red moves its Hint may need, the one attacker black's
 * defence holds, and its attempts' seed. A saga row `eases`: the stuck rule may lower its bot to any weaker Strength,
 * so the Hint must mate inside the move limit at each of them too.
 */
export interface EndgameSpec {
	readonly id: number;
	readonly strength: Strength;
	readonly moves: readonly [number, number];
	readonly attacker?: Kind;
	readonly eases: boolean;
	readonly seed: string;
}

/** Endgame `k` of the endless bank. */
export const endlessSpec = (k: number): EndgameSpec => ({
	id: idOf(k),
	strength: ((k % 5) + 1) as Strength,
	moves: ENDGAME_MOVES,
	eases: false,
	seed: `endgame-${k}`,
});

/** The spec of a saga endgame row, as the row says; null when the row is no endgame. */
export function sagaSpec(row: LevelRow): EndgameSpec | null {
	if (row.play?.kind !== 'endgame') return null;
	const { strength, attacker } = row.play;
	const { id } = row;
	return {
		id,
		strength,
		moves: movesRange(row),
		...(attacker ? { attacker } : {}),
		eases: true,
		seed: `playout-${id}`,
	};
}

/**
 * Plays `level` out as a player who taps every Hint would, against the level's bot; both seed from the start, so the
 * play-out is the same on every walk. The red moves to mate, or null when red is mated or runs out of `level.moveLimit`.
 */
function playOut(level: Level): number | null {
	let state = startRound(level);
	for (;;) {
		const end = verdict(state);
		if (end) return end === 'won' ? state.redMoves : null;
		const { position, history, trail } = state;
		const move =
			position.turn === 'red'
				? runToEnd(startHint(state))
				: chooseMoveSync(level, position, history, { seed: 0, trail });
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
		return new Solver({ type: 'mate' }, legalMoves, SOLVER_BUDGET).distance(pos, n) !== null;
	} catch (err) {
		if (err instanceof BudgetExceeded) return true;
		throw err;
	}
}

/** The red moves to mate, or the first reason the start fails. */
function proof(fen: string, spec: EndgameSpec): number | string {
	const start = parseFen(fen);
	if (!isFairStart(start)) return 'not a fair start with red to move';
	if (mateWithin(start, QUICK_MATE)) return `red mates by force within ${QUICK_MATE}: a puzzle`;
	if (mateWithin(mirror(start), BLACK_THREAT))
		return `black would mate within ${BLACK_THREAT} if red stood still`;
	const [fewest, most] = spec.moves;
	const red = playOut({ ...levelOf(spec, fen, most), moveLimit: most });
	if (red === null) return `the hint does not mate within ${most}`;
	if (red < fewest) return `the hint mates in ${red}, under ${fewest}`;
	const level = levelOf(spec, fen, red);
	for (let s = spec.eases ? spec.strength - 1 : 0; s >= 1; s--)
		if (playOut({ ...level, bot: s as Strength }) === null)
			return `the hint does not mate within ${level.moveLimit} at the eased Strength ${s}`;
	return red;
}

function levelOf(spec: EndgameSpec, fen: string, minMoves: number): Level & { kind: 'endgame' } {
	return {
		id: spec.id,
		kind: 'endgame',
		fen,
		goal: { type: 'mate' },
		moveLimit: moveLimitOf(minMoves),
		minMoves,
		bot: spec.strength,
		solution: [],
	};
}

/** Attempt `i` at `spec`: a random start of a random material class, kept when its proof holds. */
export function attemptEndgame(spec: EndgameSpec, i: number): Level | null {
	const rng = rngOf(seedOf(`${spec.seed}-${i}`));
	const { attacker } = spec;
	const { red, black } = rng.pick(
		attacker ? CLASSES.filter((c) => c.black.includes(attacker)) : CLASSES,
	);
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
	const moves = proof(fen, spec);
	return typeof moves === 'string' ? null : levelOf(spec, fen, moves);
}

/** What is wrong with the endgame `spec` names; empty when its proof still holds. */
export function endgameProblems(level: Level, spec: EndgameSpec): string[] {
	const expected = levelOf(spec, level.fen, level.minMoves);
	const out: string[] = [];
	if (JSON.stringify(level) !== JSON.stringify(expected))
		out.push(`fields differ from the rule: ${JSON.stringify(expected)}`);
	const red = proof(level.fen, spec);
	if (typeof red === 'string') out.push(red);
	else if (red !== level.minMoves)
		out.push(`the hint needs ${red} moves, minMoves is ${level.minMoves}`);
	return out.map((p) => `endgame ${spec.seed} (level ${level.id}): ${p}`);
}
