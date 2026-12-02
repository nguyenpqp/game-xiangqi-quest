import { describe, expect, it } from 'vitest';
import { type Level, levelById } from '../../config';
import { type RoundState, startRound } from '../round-state';
import { parseFen, parseMoveKey } from '../xiangqi';
import { startTrackCheck, type Track } from './hint';
import { DANGER_TIP_HOLD_MS } from './tip-hold';
import { RoundTipRules, tapTip } from './tips';

const at = (iccs: string): number => parseMoveKey(`${iccs}${iccs}`).from;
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
		expect(tapTip(QUIET, null, at('d9'))).toEqual({ key: 'assist.notYours' });
		expect(tapTip(QUIET, at('a0'), at('d9'))).toEqual({ key: 'assist.notYours' });
	});

	it("gives the selected kind's rule for a square that rule cannot reach", () => {
		expect(tapTip(QUIET, at('a0'), at('b1'))).toEqual({ key: 'assist.cantGo.rook' });
		expect(tapTip(QUIET, at('c2'), at('c3'))).toEqual({ key: 'assist.cantGo.horse' });
	});

	it('points at the check, not the rule, when only the check forbids the square', () => {
		expect(tapTip(IN_CHECK, at('a2'), at('a5'))).toEqual({ key: 'assist.checkTip' });
		expect(tapTip(IN_CHECK, at('a2'), at('b3'))).toEqual({ key: 'assist.cantGo.rook' });
	});

	it('says nothing for an empty square with nothing selected', () => {
		expect(tapTip(QUIET, null, at('e5'))).toBeNull();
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
	const mateIn2 = levelById(101) as Level;
	const black = { ...IN_CHECK, turn: 'black' as const };
	const takesChariot = { from: at('e2'), to: at('a2') };

	it('name the piece black takes, warn of the last move, then say the round is lost', () => {
		const rules = new RoundTipRules();
		expect(rules.onMove(black, takesChariot)?.board[at('a2')]?.side).toBe('black');
		rules.onRedTurn(offLine(mateIn2, 1));
		expect(shown(rules)).toEqual(['assist.pieceLost:chariot', 'assist.lastMove', 'assist.cantWin']);
	});

	it('say off track, not lost, when no piece fell', () => {
		const rules = new RoundTipRules();
		expect(rules.onMove(black, { from: at('e2'), to: at('e1') })).toBeNull();
		rules.onRedTurn(offLine(mateIn2, 1));
		expect(shown(rules)).toEqual(['assist.lastMove', 'assist.offTrack']);
	});

	it('say nothing while a win is still there', () => {
		const rules = new RoundTipRules();
		rules.onRedTurn(offLine(mateIn2, 2));
		expect(shown(rules)).toEqual([]);
	});

	it('drop every tip, and the lost piece, once red moves', () => {
		const rules = new RoundTipRules();
		rules.onMove(black, takesChariot);
		rules.onRedTurn(offLine(mateIn2, 1));
		rules.onMove(offLine(mateIn2, 1).position, takesChariot);
		expect(shown(rules)).toEqual([]);
	});
});

// "Can't win" must be proven: a false alarm sends a player who could still win back to Undo.
describe('the off-track check', () => {
	const mateIn2 = levelById(101) as Level;

	it('finds the win that takes every move left, past the hint search depth', () => {
		expect(track(offLine(mateIn2, 2))).toBe('win');
		expect(track(offLine(mateIn2, 3))).toBe('win');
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
