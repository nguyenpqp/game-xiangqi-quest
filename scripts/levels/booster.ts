import type { Level } from '../../src/game/config/index.ts';
import { scan } from '../../src/game/logic/assist/index.ts';
import { chooseMoveSync, repliesAt } from '../../src/game/logic/bot/index.ts';
import {
	playMove,
	type RoundState,
	startRound,
	verdict,
} from '../../src/game/logic/round-state/index.ts';
import {
	fileOf,
	type Kind,
	legalMoves,
	type Move,
	moveKey,
	parseFen,
	rankOf,
} from '../../src/game/logic/xiangqi/index.ts';
import { boosters } from '../../src/game/persistence/boosters.ts';
import { Solver } from './solver.ts';

/** Solver nodes one check of the moves left may spend; BudgetExceeded drops the sample. */
const BUDGET = 200_000;

/** Fields the rule adds to the level, or null when the level does not make its booster matter. */
export type BoosterRule = (level: Level) => Pick<Level, 'bait'> | null;

interface Turn {
	move: Move;
	/** The bot's reply takes the red piece that just moved. */
	takesMover: boolean;
	/** Red can still force the goal in the moves left. */
	canWin: boolean;
}

const distance = (a: number, b: number) =>
	Math.abs(fileOf(a) - fileOf(b)) + Math.abs(rankOf(a) - rankOf(b));

/** A beginner's first try: a capture, or a step that lines up with the goal square and gets closer. */
export function naturalMoves({ fen, goal }: Level): Move[] {
	const start = parseFen(fen);
	const g = 'square' in goal ? goal.square : undefined;
	return legalMoves(start).filter((m) => {
		if (start.board[m.from]?.kind === 'general') return false;
		if (start.board[m.to]) return true;
		if (g === undefined) return false;
		const lined = fileOf(m.to) === fileOf(g) || rankOf(m.to) === rankOf(g);
		return lined && distance(m.to, g) < distance(m.from, g);
	});
}

const stillWins = (s: RoundState): boolean => {
	const end = verdict(s);
	if (end) return end === 'won';
	return new Solver(s.goal, repliesAt(s.level.id), BUDGET).wins(s.position, s.movesLeft);
};

/** The game's bot answers red, seeded as the board scene seeds it. */
const botReply = (level: Level, red: RoundState): Move =>
	chooseMoveSync(level, red.position, red.history, { seed: level.id + red.history.length });

/** Red plays `move` from the start and the game's bot replies. */
function firstTurn(level: Level, move: Move): Turn | null {
	const red = playMove(startRound(level), move);
	const end = verdict(red);
	if (end === 'held') return { move, takesMover: false, canWin: false };
	if (end) return null;
	const reply = botReply(level, red);
	return { move, takesMover: reply.to === move.to, canWin: stillWins(playMove(red, reply)) };
}

export const failedTurns = (level: Level, moves: readonly Move[]): Turn[] =>
	moves.flatMap((m) => {
		const turn = firstTurn(level, m);
		return turn && !turn.canWin ? [turn] : [];
	});

/** Hint: the win takes two moves or more, and a natural first move cannot win against the bot. */
export const hintRule: BoosterRule = (level) =>
	level.minMoves >= 2 && failedTurns(level, naturalMoves(level)).length > 0 ? {} : null;

/**
 * Undo: the bait is a red Chariot capture that the bot answers by taking that Chariot, after which red
 * cannot win in the moves left. The first such capture in key order.
 */
export const undoRule: BoosterRule = (level) => {
	const start = parseFen(level.fen);
	const captures = legalMoves(start)
		.filter((m) => start.board[m.from]?.kind === 'chariot' && start.board[m.to])
		.sort((a, b) => (moveKey(a) < moveKey(b) ? -1 : 1));
	const bait = failedTurns(level, captures).find((t) => t.takesMover);
	return bait ? { bait: moveKey(bait.move) } : null;
};

/** Attackers a beginner misses: a Horse's jump and a Cannon's shot over a screen. */
const HIDDEN: readonly Kind[] = ['horse', 'cannon'];

/**
 * Scan: at the start a black Horse or Cannon attacks a red piece, which Scan marks, and some red first move lets
 * that attacker take a red piece, after which red cannot win in the moves left.
 */
export const scanRule: BoosterRule = (level) => {
	const start = parseFen(level.fen);
	const hidden = scan(start).attackers.filter((sq) =>
		HIDDEN.includes(start.board[sq]?.kind as Kind),
	);
	if (hidden.length === 0) return null;
	const punished = legalMoves(start).some((move) => {
		const red = playMove(startRound(level), move);
		if (verdict(red)) return false;
		const reply = botReply(level, red);
		const takes = red.position.board[reply.to]?.side === 'red';
		return takes && hidden.includes(reply.from) && !stillWins(playMove(red, reply));
	});
	return punished ? {} : null;
};

const { hint, undo, scan: scanItem } = boosters.items;

/** The rule a saga level must keep because a booster unlocks on it. */
export function boosterRuleOf(id: number): BoosterRule | undefined {
	if (id === hint.unlockAt) return hintRule;
	if (id === undo.unlockAt) return undoRule;
	if (id === scanItem.unlockAt) return scanRule;
	return undefined;
}
