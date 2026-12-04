import { describe, expect, it } from 'vitest';
import { CURRICULUM, type Level } from '../../src/game/config/index.ts';
import { scan } from '../../src/game/logic/assist/index.ts';
import { chooseMoveSync, repliesAt } from '../../src/game/logic/bot/index.ts';
import { playMove, startRound, undo } from '../../src/game/logic/round-state/index.ts';
import { parseFen, parseMoveKey } from '../../src/game/logic/xiangqi/index.ts';
import { boosters } from '../../src/game/persistence/boosters.ts';
import { hintRule, scanRule, undoRule } from './booster.ts';
import { sagaRecipe } from './plan.ts';
import { Solver } from './solver.ts';

const HINT_AT = boosters.items.hint.unlockAt as number;
const UNDO_AT = boosters.items.undo.unlockAt as number;
const SCAN_AT = boosters.items.scan.unlockAt as number;

/** The Hint level before this rule: its natural first moves all win, so the Hint had nothing to show. */
const OLD_HINT_LEVEL: Level = {
	id: HINT_AT,
	kind: 'puzzle',
	fen: '9/9/5k3/9/9/4P4/2p6/9/4K4/5A1R1 w - - 0 1',
	goal: { type: 'reach', square: 4 },
	moveLimit: 4,
	minMoves: 2,
	bot: 'line',
	solution: ['h0h9', 'c3b3', 'h9e9'],
};

/** The Undo level before this rule: no Chariot capture loses the Chariot, so Undo had nothing to take back. */
const OLD_UNDO_LEVEL: Level = {
	id: UNDO_AT,
	kind: 'puzzle',
	fen: '5k3/9/9/9/9/2Bp5/9/3A4p/4A4/4K3R w - - 0 1',
	goal: { type: 'reach', square: 37 },
	moveLimit: 5,
	minMoves: 3,
	bot: 'line',
	solution: ['i0g0', 'd4c4', 'g0g5', 'c4b4', 'g5b5'],
};

/** A Hint level the L7 recipe draws: taking the Soldier on the e-file loses the Chariot to the black Chariot. */
const HINT_FIT: Level = {
	id: HINT_AT,
	kind: 'puzzle',
	fen: '9/5k3/9/4r4/4p3p/9/9/9/4R4/4K4 w - - 0 1',
	goal: { type: 'capture', square: 44 },
	moveLimit: 3,
	minMoves: 2,
	bot: 'line',
	solution: ['e1i1', 'f8e8', 'i1i5'],
};

/** The Undo level of the bank at R17: taking the Soldier on a5 loses the Chariot to the black Chariot. */
const UNDO_FIT: Level = {
	id: UNDO_AT,
	kind: 'puzzle',
	fen: '9/5k3/9/r1p6/p8/9/9/R2K5/9/9 w - - 0 1',
	goal: { type: 'capture', square: 29 },
	moveLimit: 3,
	minMoves: 2,
	bot: 'line',
	solution: ['a2c2', 'f8e8', 'c2c6'],
	bait: 'a2a5',
};

/** The v2 bank's Scan level. */
const SCAN_FIT: Level = {
	id: SCAN_AT,
	kind: 'puzzle',
	fen: '9/4k4/9/8N/6n1p/7pp/9/B2A5/9/5K3 w - - 0 1',
	goal: { type: 'capture', square: 44 },
	moveLimit: 5,
	minMoves: 4,
	bot: 'line',
	solution: ['i6g5', 'i4i3', 'g5h7', 'i5i4', 'h7g5', 'e8d8', 'g5i4'],
};

describe('the level each booster unlocks on', () => {
	it('asks the Hint level for a position where a natural first move cannot win', () => {
		expect(hintRule(OLD_HINT_LEVEL)).toBeNull();
		expect(hintRule(HINT_FIT)).toEqual({});
	});

	it('asks the Undo level for a bait that loses the Chariot and the round until it is undone', () => {
		expect(undoRule(OLD_UNDO_LEVEL)).toBeNull();
		const level = UNDO_FIT;
		expect(undoRule(level)).toEqual({ bait: level.bait });

		const bait = parseMoveKey(level.bait ?? '');
		const start = startRound(level);
		expect(start.position.board[bait.from]?.kind).toBe('chariot');
		expect(start.position.board[bait.to]?.side).toBe('black');
		const red = playMove(start, bait);
		const reply = chooseMoveSync(level, red.position, red.history, { seed: level.id + 1 });
		expect(reply.to).toBe(bait.to);
		const lost = playMove(red, reply);
		expect(new Solver(lost.goal, repliesAt(level.id)).wins(lost.position, lost.movesLeft)).toBe(
			false,
		);

		const back = undo(lost);
		expect(back.position).toEqual(start.position);
		expect(new Solver(back.goal, repliesAt(level.id)).wins(back.position, back.movesLeft)).toBe(
			true,
		);
	});

	it('asks the Scan level for a Horse or Cannon lying in wait, which Scan shows', () => {
		const start = parseFen(SCAN_FIT.fen);
		const kinds = scan(start).attackers.map((sq) => start.board[sq]?.kind);
		expect(kinds.some((k) => k === 'horse' || k === 'cannon')).toBe(true);
		expect(scanRule(SCAN_FIT)).toEqual({});
	});

	it("puts each rule on exactly its booster's unlock level, so a full rerun keeps it", () => {
		const ruled = CURRICULUM.filter((r) => sagaRecipe(r.id)?.booster).map((r) => r.id);
		const unlocks = Object.values(boosters.items).map((b) => b.unlockAt);
		expect(ruled).toEqual(unlocks);
	});
});
