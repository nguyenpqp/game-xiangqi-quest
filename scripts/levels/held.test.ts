import { expect, it } from 'vitest';
import {
	blackMovesAt,
	type Level,
	levelById,
	sagaLevels,
	WELCOME_LEVEL,
} from '../../src/game/config/index.ts';
import { repliesAt } from '../../src/game/logic/bot/index.ts';
import {
	openMoves,
	playMove,
	startRound,
	verdict,
} from '../../src/game/logic/round-state/index.ts';
import { legalMoves, moveKey, parseFen, parseMoveKey } from '../../src/game/logic/xiangqi/index.ts';
import { HELD_PAST_LIMIT, MAX_REFUSED_FIRST, reachesHeld, refusedFirstMoves } from './held.ts';
import { problemsOf } from './verify.ts';

const deadEnd = (level: Level, extraMoves = 0): boolean =>
	reachesHeld(
		parseFen(level.fen),
		level.goal,
		repliesAt(level.id),
		blackMovesAt(level.id),
		level.moveLimit + extraMoves,
	);

const refused = (level: Level): number =>
	refusedFirstMoves(parseFen(level.fen), level.goal, repliesAt(level.id), blackMovesAt(level.id));

// The stored L9 when the refusal came in: a Chariot move along rank 8 boxes the black General, and the still
// Soldiers alone could move. The round refuses that move, so a beginner's first move no longer fails the round, but
// it refused 8 of 13 first moves, and the bank bounds that.
const L9: Level = {
	id: 9,
	kind: 'puzzle',
	fen: '9/6R2/3k5/2p3p2/9/9/9/9/9/4K4 w - - 0 1',
	goal: { type: 'captureAll' },
	moveLimit: 3,
	minMoves: 2,
	bot: 'line',
	solution: ['g8g6', 'd7d8', 'g6c6'],
};

it('passes a level where the round refuses each move that leaves black held', () => {
	const start = startRound(L9);
	const boxing = parseMoveKey('g8h8');
	expect(legalMoves(start.position).map(moveKey)).toContain('g8h8');
	expect(verdict(playMove(start, boxing))).toBe('held');
	expect(openMoves(start).map(moveKey)).not.toContain('g8h8');
	expect(deadEnd(L9)).toBe(false);
	expect(deadEnd(WELCOME_LEVEL)).toBe(false);
});

it('bounds the first moves a level refuses, as the round counts them', () => {
	expect(refused(L9)).toBe(8);
	expect(problemsOf(L9)).toContain('level 9: the round refuses 8 red first moves, more than 1');
	for (const level of [WELCOME_LEVEL, ...sagaLevels]) {
		const start = startRound(level);
		const round = legalMoves(start.position).length - openMoves(start).length;
		expect({ id: level.id, refused: refused(level) }).toEqual({ id: level.id, refused: round });
		expect(round).toBeLessThanOrEqual(MAX_REFUSED_FIRST);
	}
});

// A held end may cost only the last revive move, where the round fails anyway. The rows here search fast; the whole
// bank takes minutes, and HELD_SWEEP=1 checks it.
it('reaches no held end after a revive with a red move to spare', () => {
	const rows =
		process.env.HELD_SWEEP === '1'
			? sagaLevels
			: [2, 3, 4, 6, 9, 10, 11].map((id) => levelById(id) as Level);
	for (const level of [WELCOME_LEVEL, ...rows])
		expect(deadEnd(level, HELD_PAST_LIMIT), `level ${level.id}`).toBe(false);
}, 600_000);

// The black General is boxed by its own still Advisors, and the still Soldier can move: whatever red plays, black is held, and no refusal can help.
it('refuses a level where every red move leaves black held', () => {
	const boxed: Level = {
		...(levelById(4) as Level),
		fen: '3aka3/4a4/9/p8/9/9/9/9/9/4K4 w - - 0 1',
	};
	expect(deadEnd(boxed)).toBe(true);
	expect(refused(boxed)).toBe(0);
});
