import { describe, expect, it } from 'vitest';
import { type Level, levelById } from '../../config';
import { chooseMoveSync } from '../bot';
import { legalMoves, parseMoveKey } from '../xiangqi';
import {
	markHintUsed,
	playMove,
	type RoundState,
	revive,
	stars,
	startRound,
	undo,
	verdict,
} from './index';

const level = (id: number): Level => levelById(id) as Level;

/** The first red move that does not win, played by another piece than the solution's first move. */
function playNonWinning(state: RoundState): RoundState {
	const key = parseMoveKey(state.level.solution[0] as string);
	for (const m of legalMoves(state.position).filter((move) => move.from !== key.from)) {
		const after = playMove(state, m);
		if (verdict(after) !== 'won') return after;
	}
	throw new Error('every red move wins');
}

/** A red move that does not win, then the bot's reply when the round goes on. */
function wasteTurn(state: RoundState): RoundState {
	const after = playNonWinning(state);
	if (verdict(after)) return after;
	const reply = chooseMoveSync(state.level, after.position, after.history, { seed: 1 });
	return playMove(after, reply);
}

describe('a round of level 1', () => {
	it('wins with 3 stars on the solution move, as the minimum count', () => {
		const won = playMove(startRound(level(1)), parseMoveKey(level(1).solution[0] as string));
		expect(verdict(won)).toBe('won');
		expect(won.movesLeft).toBe(level(1).moveLimit - 1);
		expect(stars(won)).toBe(3);
	});

	it('gives 2 stars past the minimum and 1 star once a hint was used', () => {
		const won = playMove(startRound(level(1)), parseMoveKey(level(1).solution[0] as string));
		expect(stars({ ...won, redMoves: level(1).minMoves + 1 })).toBe(2);
		expect(stars(markHintUsed(won))).toBe(1);
	});

	it('runs out of moves, and a revive gives 2 moves the player can use', () => {
		let state = startRound(level(1));
		while (state.movesLeft > 1) state = wasteTurn(state);
		state = playNonWinning(state);
		expect(verdict(state)).toBe('outOfMoves');
		const revived = revive(state);
		expect(revived.movesLeft).toBe(2);
		expect(verdict(revived)).toBeNull();
		// Black is still to move: the bot replies, then red plays on.
		const reply = chooseMoveSync(revived.level, revived.position, revived.history, { seed: 1 });
		const redTurn = playMove(revived, reply);
		expect(redTurn.position.turn).toBe('red');
		expect(legalMoves(redTurn.position).length).toBeGreaterThan(0);
	});
});

describe('the round log', () => {
	it('records a red capture with the square it took', () => {
		const won = playMove(startRound(level(1)), parseMoveKey('a1a3'));
		expect(won.captures).toEqual([{ piece: { side: 'black', kind: 'soldier' }, square: 54 }]);
		expect(won.history).toEqual(['a1a3']);
	});

	it('undo takes back the red move and the reply, and gives the move back', () => {
		const start = startRound(level(5));
		const turn = wasteTurn(start);
		expect(turn.history).toHaveLength(2);
		const back = undo(turn);
		expect(back.position).toEqual(start.position);
		expect(back.movesLeft).toBe(start.movesLeft);
		expect(back.history).toEqual([]);
		expect(back.redMoves).toBe(0);
		expect(undo(back)).toBe(back);
	});
});

describe('the end of the game by Xiangqi rules', () => {
	it('counts black with no legal move as a red win, and red with none as mated', () => {
		const base = startRound(level(41));
		const blackStuck = { ...base, position: positionOf('R2k5/R8/9/9/9/9/9/9/9/4K4 b') };
		expect(verdict(blackStuck)).toBe('won');
		const redStuck = { ...base, position: positionOf('3k5/9/9/9/9/9/9/9/r8/4K1r2 w') };
		expect(verdict(redStuck)).toBe('mated');
	});
});

function positionOf(fen: string): RoundState['position'] {
	return startRound({ ...level(1), fen: `${fen} - - 0 1` }).position;
}
