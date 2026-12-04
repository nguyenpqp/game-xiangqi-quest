import { expect, it } from 'vitest';
import { blackMovesAt, type Level, levelById, WELCOME_LEVEL } from '../../src/game/config/index.ts';
import { repliesAt } from '../../src/game/logic/bot/index.ts';
import { openMoves, startRound } from '../../src/game/logic/round-state/index.ts';
import { moveKey, parseFen } from '../../src/game/logic/xiangqi/index.ts';
import { reachesHeld } from './build.ts';

const deadEnd = (level: Level): boolean =>
	reachesHeld(
		parseFen(level.fen),
		level.goal,
		repliesAt(level.id),
		blackMovesAt(level.id),
		level.moveLimit,
	);

// On L9 a Chariot move along rank 8 boxes the black General, and the still Soldiers alone could move. The round
// refuses that move, so the level stays: a beginner's first move no longer fails the round.
it('passes a level where the round refuses each move that leaves black held', () => {
	const l9 = levelById(9) as Level;
	expect(openMoves(startRound(l9)).map(moveKey)).not.toContain('g8h8');
	expect(deadEnd(l9)).toBe(false);
	expect(deadEnd(WELCOME_LEVEL)).toBe(false);
});

// The black General is boxed by its own still Advisors, and the still Soldier can move: whatever red plays, black is held, and no refusal can help.
it('refuses a level where every red move leaves black held', () => {
	const boxed: Level = {
		...(levelById(4) as Level),
		fen: '3aka3/4a4/9/p8/9/9/9/9/9/4K4 w - - 0 1',
	};
	expect(deadEnd(boxed)).toBe(true);
});
