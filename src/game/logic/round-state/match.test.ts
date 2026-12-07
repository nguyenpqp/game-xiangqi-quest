import { describe, expect, it } from 'vitest';
import { type Level, levelById, MATCH_MOVE_CAP, SAGA_SIZE } from '../../config';
import { applyMove, moveKey, parseFen, parseMoveKey, type Seen, seenAt } from '../xiangqi';
import { openMoves, playMove, type RoundState, startRound, undo, verdict } from './index';

/** A hand-built trail entry: position `key`, reached by a move that chased nothing. */
const seen = (key: string, check = false): Seen => ({ key, check, chased: [], move: null });

/** Red's Chariot follows a loose black Horse between c7 and a6, up to red's third same chase (a0c0). */
const CHASE_FEN = '4k4/9/2n6/9/9/9/9/9/9/1R1K5 w';
const CHASE_LINE = ['b0c0', 'c7a6', 'c0a0', 'a6c7', 'a0c0', 'c7a6', 'c0a0', 'a6c7'];

/** The first endless level: a full game. */
const GAME = levelById(SAGA_SIZE + 1) as Level;

/** Red to have just moved, black to move, from `fen` with `movesLeft` red moves left. */
const after = (fen: string, movesLeft: number): RoundState => ({
	...startRound(GAME),
	position: parseFen(fen),
	movesLeft,
});

/** Black to move with a full army left: no mate. */
const OPEN = 'rnbakabnr/9/1c5c1/p1p1p1p1p/9/9/P1P1P1P1P/1C5C1/9/RNBAKABNR b - - 0 1';
/** Black to move, mated: two red Chariots hold ranks 9 and 8. */
const MATED = 'R3k4/R8/9/9/9/9/9/9/9/3K5 b - - 0 1';

describe('a full game', () => {
	it('gives red the cap in moves', () => {
		expect(startRound(GAME).movesLeft).toBe(MATCH_MOVE_CAP);
	});

	// The cap ends a game that never repeats and never mates; the round reports it as a draw.
	it('ends at the cap with no mate', () => {
		expect(verdict(after(OPEN, 0))).toBe('outOfMoves');
		expect(verdict(after(OPEN, 1))).toBeNull();
	});

	it('is won by a mate on the last move', () => {
		expect(verdict(after(MATED, 0))).toBe('won');
	});

	it('keeps the seed it starts with, so the bot of one game differs from the next', () => {
		expect(startRound(GAME, 123).seed).toBe(123);
		expect(startRound(GAME).seed).toBe(GAME.id);
	});
});

/** A full game from `fen` with `line` played. */
const played = (fen: string, line: readonly string[], level: Level = GAME): RoundState =>
	line.reduce((state, key) => playMove(state, parseMoveKey(key)), startRound({ ...level, fen }));

/** Both Generals shuffle: d0-d1 for red, f9-f8 for black. */
const KINGS = '5k3/9/9/9/9/9/9/9/9/3K5 w';
const SHUFFLE = ['d0d1', 'f9f8', 'd1d0', 'f8f9'];

const idle = (key: string): Seen => seen(key);

/**
 * A hand-built trail for `fen`: the one move of the side to move, `only`, would close a third loop of its checks
 * while the other side never checked.
 */
function onlyBanned(fen: string, only: string): RoundState {
	const state = startRound({ ...GAME, fen });
	const banned = seenAt(applyMove(state.position, parseMoveKey(only)).position);
	const trail = [idle('s'), banned, idle('o1'), seen('m', true), idle('o2')];
	return {
		...state,
		trail: [...trail, banned, idle('o3'), seen('m2', true), seenAt(state.position)],
	};
}

describe('a full game under the repeat rules', () => {
	// Two sides that only shuffle end the game as a draw, not after 100 moves of nothing.
	it('is a draw on the third occurrence of a position', () => {
		expect(verdict(played(KINGS, [...SHUFFLE, ...SHUFFLE.slice(0, 3)]))).toBeNull();
		expect(verdict(played(KINGS, [...SHUFFLE, ...SHUFFLE]))).toBe('repeated');
	});

	// Undo takes a move back, so the occurrence it made must go too: else the board shows one game and the rule judges another.
	it('takes the occurrence back with Undo', () => {
		const back = undo(played(KINGS, [...SHUFFLE, ...SHUFFLE]));
		expect(back.trail).toHaveLength(7);
		expect(verdict(back)).toBeNull();
	});

	// Hand-built trails: a side whose every legal move is banned has lost, as a side with no legal move has.
	it('is lost by red, and won by red, when the side to move has only banned moves', () => {
		expect(verdict(onlyBanned('3k5/9/9/9/9/9/9/3r1n3/3R5/3K5 w', 'd1d2'))).toBe('mated');
		expect(verdict(onlyBanned('3k5/3r5/3R1N3/9/9/9/9/9/9/3K5 b', 'd8d7'))).toBe('won');
	});

	// A puzzle's move limit already ends a loop, and its levels were proven without the rules.
	it('leaves a puzzle level without a trail and its verdicts as they were', () => {
		const puzzle = levelById(1) as Level;
		const state = played(KINGS, [...SHUFFLE, ...SHUFFLE], {
			...puzzle,
			goal: { type: 'mate' },
			moveLimit: 10,
		});
		expect(state.trail).toEqual([]);
		expect(verdict(state)).toBeNull();
	});
});

// The round must record what each move chased, or the chase rule could never ban anything in play.
it('bans the third chase of one piece in a full game', () => {
	const state = played(CHASE_FEN, CHASE_LINE);
	expect(openMoves(state).map(moveKey)).not.toContain('a0c0');
	expect(openMoves(state).map(moveKey)).toContain('a0b0');
	expect(verdict(state)).toBeNull();
});
