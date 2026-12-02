import { describe, expect, it } from 'vitest';
import { type Level, levelById } from '../../src/game/config/index.ts';
import { scan } from '../../src/game/logic/assist/index.ts';
import { chooseMoveSync } from '../../src/game/logic/bot/index.ts';
import { playMove, startRound, undo } from '../../src/game/logic/round-state/index.ts';
import { parseFen, parseMoveKey } from '../../src/game/logic/xiangqi/index.ts';
import { boosters } from '../../src/game/persistence/boosters.ts';
import { hintRule, scanRule, undoRule } from './booster.ts';
import { jobs } from './plan.ts';
import { Solver } from './solver.ts';
import { problemsOf } from './verify.ts';

/** Level 5 before this rule: its natural first moves all win, so the Hint had nothing to show. */
const OLD_FIVE: Level = {
	id: 5,
	kind: 'puzzle',
	fen: '9/9/5k3/9/9/4P4/2p6/9/4K4/5A1R1 w - - 0 1',
	goal: { type: 'reach', square: 4 },
	moveLimit: 4,
	minMoves: 2,
	bot: 'line',
	solution: ['h0h9', 'c3b3', 'h9e9'],
};

/** Level 8 before this rule: no Chariot capture loses the Chariot, so Undo had nothing to take back. */
const OLD_EIGHT: Level = {
	id: 8,
	kind: 'puzzle',
	fen: '5k3/9/9/9/9/2Bp5/9/3A4p/4A4/4K3R w - - 0 1',
	goal: { type: 'reach', square: 37 },
	moveLimit: 5,
	minMoves: 3,
	bot: 'line',
	solution: ['i0g0', 'd4c4', 'g0g5', 'c4b4', 'g5b5'],
};

const level = (id: number): Level => levelById(id) as Level;

describe('the level each booster unlocks on', () => {
	it('unlocks the Hint on level 5, where a natural first move cannot win', () => {
		expect(boosters.items.hint.unlockAt).toBe(5);
		expect(hintRule(OLD_FIVE)).toBeNull();
		expect(hintRule(level(5))).toEqual({});
		expect(problemsOf(level(5))).toEqual([]);
	});

	it('unlocks Undo on level 8, whose bait loses the Chariot and the round until it is undone', () => {
		expect(boosters.items.undo.unlockAt).toBe(8);
		expect(undoRule(OLD_EIGHT)).toBeNull();
		const eight = level(8);
		expect(undoRule(eight)).toEqual({ bait: eight.bait });
		expect(problemsOf(eight)).toEqual([]);

		const bait = parseMoveKey(eight.bait ?? '');
		const start = startRound(eight);
		expect(start.position.board[bait.from]?.kind).toBe('chariot');
		expect(start.position.board[bait.to]?.side).toBe('black');
		const red = playMove(start, bait);
		const reply = chooseMoveSync(eight, red.position, red.history, { seed: eight.id + 1 });
		expect(reply.to).toBe(bait.to);
		const lost = playMove(red, reply);
		expect(new Solver(lost.goal).wins(lost.position, lost.movesLeft)).toBe(false);

		const back = undo(lost);
		expect(back.position).toEqual(start.position);
		expect(new Solver(back.goal).wins(back.position, back.movesLeft)).toBe(true);
	});

	it('unlocks Scan on level 31, the first without free danger squares, where Scan shows a Horse or Cannon lying in wait', () => {
		expect(boosters.items.scan.unlockAt).toBe(31);
		const level31 = level(31);
		const start = parseFen(level31.fen);
		const kinds = scan(start).attackers.map((sq) => start.board[sq]?.kind);
		expect(kinds.some((k) => k === 'horse' || k === 'cannon')).toBe(true);
		expect(scanRule(level31)).toEqual({});
		expect(problemsOf(level31)).toEqual([]);
	});

	it('keeps the rule on exactly the unlock slots, so a full rerun keeps it', () => {
		const ruled = jobs()
			.filter((j) => j.recipe.booster)
			.map((j) => j.name);
		expect(ruled).toEqual(['saga-5', 'saga-8', 'saga-31']);
	});
});
