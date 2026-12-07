import { describe, expect, it } from 'vitest';
import { blackMovesAt, type Level, matchOf } from '../../config';
import { playMove, type RoundState, startRound } from '../round-state';
import { applyMove, parseFen, parseMoveKey, type Seen } from '../xiangqi';
import { startTrackCheck, type Track } from './hint';
import { DANGER_TIP_HOLD_MS } from './tip-hold';
import { lockedTip, RoundTipRules, tapTip } from './tips';

/** A hand-built trail entry: position `key`, reached by a move that chased nothing. */
const seen = (key: string, check = false): Seen => ({ key, check, chased: [], move: null });

const at = (iccs: string): number => parseMoveKey(`${iccs}${iccs}`).from;

/** A mate in 2 with one spare move. */
const MATE_IN_2: Level = {
	id: 143,
	kind: 'puzzle',
	fen: '1N1k2b2/7R1/7Cb/9/9/9/9/3r5/3c5/5K3 w - - 0 1',
	goal: { type: 'mate' },
	moveLimit: 3,
	minMoves: 2,
	bot: 'line',
	solution: ['b9c7', 'd9e9', 'h8e8'],
};
const QUIET = parseFen('3k5/9/9/9/9/9/9/2N6/9/R3K4 w - - 0 1');
const IN_CHECK = parseFen('3k5/9/9/9/9/9/9/R3r4/9/4K4 w - - 0 1');

function track(state: RoundState): Track {
	const run = startTrackCheck(state);
	for (;;) {
		const result = run.step(30);
		if (result) return result;
	}
}

/** `level` played off its solution, with `movesLeft` moves left. */
const offLine = (level: Level, movesLeft: number): RoundState => ({
	...startRound({ ...level, solution: [] }),
	movesLeft,
});

// A beginner who taps wrongly must learn why: whose piece it was, or how the selected kind moves.
describe('a tap that neither moves nor selects', () => {
	it("says a black piece is the opponent's, with or without a red piece selected", () => {
		expect(tapTip(QUIET, null, at('d9'), [])).toEqual({ key: 'assist.notYours' });
		expect(tapTip(QUIET, at('a0'), at('d9'), [])).toEqual({ key: 'assist.notYours' });
	});

	it("gives the selected kind's rule for a square that rule cannot reach", () => {
		expect(tapTip(QUIET, at('a0'), at('b1'), [])).toEqual({ key: 'assist.cantGo.rook' });
		expect(tapTip(QUIET, at('c2'), at('c3'), [])).toEqual({ key: 'assist.cantGo.horse' });
	});

	it('points at the check, not the rule, when only the check forbids the square', () => {
		expect(tapTip(IN_CHECK, at('a2'), at('a5'), [])).toEqual({ key: 'assist.checkTip' });
		expect(tapTip(IN_CHECK, at('a2'), at('b3'), [])).toEqual({ key: 'assist.cantGo.rook' });
	});

	it('says nothing for an empty square with nothing selected', () => {
		expect(tapTip(QUIET, null, at('e5'), [])).toBeNull();
	});

	it('names a rule the board does not show: the facing Generals, a pin, a blocked leg', () => {
		let pinned = parseFen('9/9/4k3b/2P6/6N2/3C2p2/9/9/3K5/9 w - - 0 1');
		for (const key of ['g5e4', 'e7d7']) pinned = applyMove(pinned, parseMoveKey(key)).position;
		expect(tapTip(pinned, at('d4'), at('c4'), [])).toEqual({ key: 'assist.why.facing' });
		const byChariot = parseFen('4k4/9/9/9/4r4/9/9/9/4N4/4K4 w - - 0 1');
		expect(tapTip(byChariot, at('e1'), at('d3'), [])).toEqual({ key: 'assist.why.selfCheck' });
		const hobbled = parseFen('3k5/9/9/9/9/9/2P6/2N6/9/4K4 w - - 0 1');
		expect(tapTip(hobbled, at('c2'), at('d4'), [])).toEqual({ key: 'assist.why.horseLeg' });
	});

	it('says why a piece with no legal move is stuck, unless the check cue already does', () => {
		const between = parseFen('4k4/9/9/9/9/9/9/9/4N4/4K4 w - - 0 1');
		expect(lockedTip(between, at('e1'), [])).toEqual({ key: 'assist.why.facing' });
		expect(lockedTip(QUIET, at('a0'), [])).toBeNull();
		expect(lockedTip(IN_CHECK, at('a2'), [])).toBeNull();
	});
});

/** The tips `rules` shows, in order, the off-track check run to its end first. */
function shown(rules: RoundTipRules): string[] {
	while (rules.searching) rules.stepTrack();
	const keys: string[] = [];
	for (let tip = rules.queue.current; tip; tip = rules.queue.current) {
		keys.push('piece' in tip ? `${tip.key}:${tip.piece}` : tip.key);
		rules.queue.tick(DANGER_TIP_HOLD_MS);
	}
	return keys;
}

// A beginner must hear what went wrong as it happens, and what to do about it.
describe('the round tips', () => {
	const mateIn2 = MATE_IN_2;
	const black = { ...IN_CHECK, turn: 'black' as const };
	const takesChariot = { from: at('e2'), to: at('a2') };

	it('name the piece black takes, warn of the last move, then say the round is lost', () => {
		const rules = new RoundTipRules();
		expect(rules.onMove(black, takesChariot, [])?.board[at('a2')]?.side).toBe('black');
		rules.onRedTurn(offLine(mateIn2, 1));
		expect(shown(rules)).toEqual(['assist.pieceLost:chariot', 'assist.lastMove', 'assist.cantWin']);
	});

	it('say off track, not lost, when no piece fell', () => {
		const rules = new RoundTipRules();
		expect(rules.onMove(black, { from: at('e2'), to: at('e1') }, [])).toBeNull();
		rules.onRedTurn(offLine(mateIn2, 1));
		expect(shown(rules)).toEqual(['assist.lastMove', 'assist.offTrack']);
	});

	it('say nothing while a win is still there', () => {
		const rules = new RoundTipRules();
		rules.onRedTurn(offLine(mateIn2, 2));
		expect(shown(rules)).toEqual([]);
	});

	// Black can close the loop too: S A B C S D E F S draws on black's move, so red must hear it when black repeats.
	it('warn of a draw when black makes a position the second time', () => {
		const rules = new RoundTipRules();
		const trail = ['S', 'A', 'B', 'C', 'S'].map((key) => seen(key));
		rules.onMove(black, { from: at('e2'), to: at('e1') }, trail);
		expect(shown(rules)).toEqual(['assist.repeat.draw']);
	});

	// The perpetual-check warning tells its mover to change; after black's check it would tell red to stop the bot.
	it('give no perpetual-check warning after black checks into a position the second time', () => {
		const rules = new RoundTipRules();
		const checks = [false, false, true, false, true];
		const trail = ['S', 'A', 'B', 'C', 'S'].map((key, i) => seen(key, checks[i]));
		rules.onMove(black, { from: at('e2'), to: at('e1') }, trail);
		expect(shown(rules)).toEqual([]);
	});

	it('drop every tip, and the lost piece, once red moves', () => {
		const rules = new RoundTipRules();
		rules.onMove(black, takesChariot, []);
		rules.onRedTurn(offLine(mateIn2, 1));
		rules.onMove(offLine(mateIn2, 1).position, takesChariot, []);
		expect(shown(rules)).toEqual([]);
	});
});

// "Can't win" must be proven: a false alarm sends a player who could still win back to Undo.
describe('the off-track check', () => {
	const mateIn2 = MATE_IN_2;

	it('finds the win that takes every move left, past the hint search depth', () => {
		expect(track(offLine(mateIn2, 2))).toBe('win');
		expect(track(offLine(mateIn2, 3))).toBe('win');
	});

	// The bot keeps a Soldier still before its chapter: a proof against a Soldier step would call lost a round red wins.
	it('finds the win the bot leaves, off the line, where every legal reply would hold', () => {
		const still: Level = {
			...mateIn2,
			id: 1,
			// STILL_SOLDIERS of the bot's fixtures, which this layer may not import.
			fen: '3k5/9/9/p3p3R/9/9/9/9/9/5K3 w - - 0 1',
			goal: { type: 'captureAll' },
		};
		expect(blackMovesAt(still.id).has('soldier')).toBe(false);
		expect(track(offLine(still, 2))).toBe('win');
	});

	it('proves no win when the moves left are too few', () => {
		expect(track(offLine(mateIn2, 1))).toBe('noWin');
	});

	it('says win at once while the round follows the solution', () => {
		expect(startTrackCheck(startRound(mateIn2)).step(0)).toBe('win');
	});

	it('gives up as unknown when too many moves are left to prove anything', () => {
		const slow: Level = {
			...mateIn2,
			fen: '3k5/9/9/p1p1p1p1p/9/9/9/9/9/R3K4 w - - 0 1',
			goal: { type: 'captureAll' },
		};
		expect(track(offLine(slow, 10))).toBe('unknown');
	});
});

const sketch = (line: readonly string[]): RoundState =>
	line.reduce(
		(state, key) => playMove(state, parseMoveKey(key)),
		startRound({ ...matchOf(143, { rung: 1 }), fen: '4k4/9/9/9/9/9/9/9/9/R2K5 w' }),
	);

// A player who checks to and fro must hear, before the third time, that it will be refused, and why when it is.
describe('the repeat-rule tips', () => {
	const loop = ['a0a9', 'e9e8', 'a9a8', 'e8e9', 'a8a9', 'e9e8', 'a9a8', 'e8e9'];

	it('warn at the second same check', () => {
		const rules = new RoundTipRules();
		const before = sketch(loop.slice(0, 4));
		rules.onMove(before.position, parseMoveKey('a8a9'), sketch(loop.slice(0, 5)).trail);
		expect(shown(rules)).toEqual(['assist.repeat.perpetualCheck']);
	});

	it('name the ban on a tap at the third, and nothing outside the rules', () => {
		const { position, trail } = sketch(loop);
		expect(tapTip(position, at('a8'), at('a9'), trail)).toEqual({
			key: 'assist.why.perpetualCheck',
		});
		expect(tapTip(position, at('a8'), at('a9'), [])).toBeNull();
	});
});
