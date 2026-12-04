import { describe, expect, it } from 'vitest';
import { type Level, levelById, sagaLevels } from '../../config';
import { chooseMoveSync } from '../bot';
import { legalMoves, moveKey, parseFen, parseMoveKey } from '../xiangqi';
import {
	markHintUsed,
	openMoves,
	playMove,
	type RoundState,
	revive,
	stars,
	startRound,
	stuckWin,
	undo,
	verdict,
} from './index';

const level = (id: number): Level => levelById(id) as Level;

function playNonWinning(state: RoundState): RoundState {
	for (const m of legalMoves(state.position)) {
		const after = playMove(state, m);
		if (verdict(after) !== 'won') return after;
	}
	throw new Error('every red move wins');
}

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
		const reply = chooseMoveSync(revived.level, revived.position, revived.history, { seed: 1 });
		const redTurn = playMove(revived, reply);
		expect(redTurn.position.turn).toBe('red');
		expect(legalMoves(redTurn.position).length).toBeGreaterThan(0);
	});
});

describe('the round log', () => {
	it('records a red capture with the square it took', () => {
		const opensOnCapture = sagaLevels.find(
			(l) => parseFen(l.fen).board[parseMoveKey(l.solution[0] ?? '').to] !== null,
		) as Level;
		const key = opensOnCapture.solution[0] as string;
		const start = startRound(opensOnCapture);
		const won = playMove(start, parseMoveKey(key));
		const square = parseMoveKey(key).to;
		expect(won.captures).toEqual([{ piece: start.position.board[square], square }]);
		expect(won.captures[0]?.piece.side).toBe('black');
		expect(won.history).toEqual([key]);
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

	// The result names black's lack of moves only when that, not the goal, won: a capture win credits the capture.
	it('credits a win to black being stuck only when no goal other than mate was met', () => {
		const captured = play(startRound(level(23)), level(23).solution);
		expect(verdict(captured)).toBe('won');
		expect(stuckWin(captured)).toBeNull();
		const stalemated = play(
			startRound({
				...level(1),
				fen: '3k5/9/R8/9/9/9/9/9/9/4K4 w - - 0 1',
				goal: { type: 'mate' },
			}),
			['a7a8'],
		);
		expect(stuckWin(stalemated)).toBe('stalemate');
	});
});

// R17: a black kind that may not move yet never moves, whatever red plays; the round ends, and not as a win.
describe('black with only a move of a kind that may not move yet', () => {
	// After a1a8 the General on e9 has no step, and the Soldier on c6 has black's only legal move.
	const BOXED = '4k4/9/9/2p6/9/9/9/9/R4R3/3K5 w - - 0 1';
	const boxed = (id: number, moveLimit = 5): RoundState =>
		play(startRound({ ...level(id), fen: BOXED, moveLimit }), ['a1a8']);

	it('ends the round while the Soldier is held, as no win', () => {
		const state = boxed(4);
		expect(legalMoves(state.position).map((m) => state.position.board[m.from]?.kind)).toEqual([
			'soldier',
		]);
		expect(verdict(state)).toBe('held');
	});

	// A beginner must not lose the round to a move that looks fine: the round refuses it while red has another.
	it('leaves the move that holds black out of the moves red may play', () => {
		const start = startRound({ ...level(4), fen: BOXED, moveLimit: 5 });
		const open = openMoves(start).map(moveKey);
		expect(open).not.toContain('a1a8');
		expect(open).toContain('a1a7');
		expect(openMoves(start, parseMoveKey('a1a8').from).map(moveKey)).not.toContain('a1a8');
	});

	// The black General is boxed by its own still Advisors, and the still Soldier can move: red must still have a move, so the round can end.
	it('keeps every move when each one holds black', () => {
		const start = startRound({ ...level(4), fen: '3aka3/4a4/9/p8/9/9/9/9/9/4K4 w - - 0 1' });
		expect(openMoves(start).map(moveKey).sort()).toEqual(['e0d0', 'e0e1', 'e0f0']);
	});

	// More moves cannot help: black can never answer, so the revive is not offered.
	it('ends as held, not out of moves, on the last move', () => {
		expect(verdict(boxed(4, 1))).toBe('held');
	});

	it('goes on once the Soldier may move', () => {
		expect(verdict(boxed(21))).toBeNull();
	});

	it('goes on at a low id on an endgame, which moves every kind', () => {
		expect(verdict({ ...boxed(4), level: { ...level(4), kind: 'endgame', bot: 3 } })).toBeNull();
	});
});

function positionOf(fen: string): RoundState['position'] {
	return startRound({ ...level(1), fen: `${fen} - - 0 1` }).position;
}

const sq = (iccs: string): number => parseMoveKey(`${iccs}${iccs}`).from;
const play = (state: RoundState, keys: string[]): RoundState =>
	keys.reduce((s, key) => playMove(s, parseMoveKey(key)), state);

const hunt = (fen: string): Level => ({
	...level(1),
	fen,
	goal: { type: 'capture', square: sq('c2') },
	moveLimit: 5,
	solution: [],
});

describe('a capture goal follows the marked piece', () => {
	// Black may run with the marked piece; the goal must not die on an empty square.
	it('moves the goal square with the piece, and wins when red takes it there', () => {
		const fled = play(startRound(hunt('3k5/9/9/9/9/9/9/2n6/9/R3K4 w - - 0 1')), ['a0a1', 'c2b4']);
		expect(fled.goal).toEqual({ type: 'capture', square: sq('b4') });
		const won = play(fled, ['a1a4', 'd9d8', 'a4b4']);
		expect(verdict(won)).toBe('won');
	});

	it('puts the goal square back on undo', () => {
		const fled = play(startRound(hunt('3k5/9/9/9/9/9/9/2n6/9/R3K4 w - - 0 1')), ['a0a1', 'c2b4']);
		expect(undo(fled).goal).toEqual({ type: 'capture', square: sq('c2') });
	});

	it('is not met when the piece steps onto a square where red took another piece', () => {
		const state = play(startRound(hunt('3k5/9/9/9/9/9/9/2n6/p8/R3K4 w - - 0 1')), ['a0a1', 'c2a1']);
		expect(state.goal).toEqual({ type: 'capture', square: sq('a1') });
		expect(verdict(state)).not.toBe('won');
	});
});
