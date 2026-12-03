import { describe, expect, it } from 'vitest';
import { applyMove, legalMoves, parseFen, parseMoveKey, seenAt, type Trail } from '../xiangqi';
import { checkAnswers } from './check-answers';

const at = (iccs: string): number => parseMoveKey(`${iccs}${iccs}`).from;
const play = (fen: string, ...keys: string[]) =>
	keys.reduce((pos, key) => applyMove(pos, parseMoveKey(key)).position, parseFen(fen));

// A beginner in check must see every piece that can save the General, not only the General.
describe('checkAnswers', () => {
	it('names the General and the Elephant that blocks, not the Chariot that cannot help (level 7)', () => {
		const pos = play('9/4a4/3k5/9/9/5r3/2R6/9/4K4/6B2 w - - 0 1', 'c3c9', 'f4e4');
		expect(checkAnswers(pos, [])).toEqual([at('e1'), at('g0')]);
	});

	it('names a piece that captures the attacker', () => {
		const pos = parseFen('3k5/9/9/9/9/9/9/R3r4/9/4K4 w - - 0 1');
		expect(checkAnswers(pos, [])).toContain(at('a2'));
	});

	it('names nothing when red is not in check or black is to move', () => {
		expect(checkAnswers(parseFen('3k5/9/9/9/9/9/9/9/9/R3K4 w - - 0 1'), [])).toEqual([]);
		expect(checkAnswers(parseFen('9/9/3k5/9/9/9/9/4r4/9/4K4 b - - 0 1'), [])).toEqual([]);
	});

	// The cue must not point at a piece the board then refuses to move.
	it('names no piece whose only answer the repeat rules ban as a third same check', () => {
		const pos = parseFen('4k4/9/9/9/R3r4/9/9/8R/9/3RKR3 w - - 0 1');
		const capture = parseMoveKey('a5e5');
		expect(legalMoves(pos, at('a5'))).toEqual([capture]);
		const checked = seenAt(applyMove(pos, capture).position);
		// Red took on e5 with check twice before; one black move in that loop gave no check.
		const trail: Trail = [
			seenAt(pos),
			checked,
			{ key: 'a', check: false },
			checked,
			{ key: 'b', check: false },
			{ key: 'c', check: true },
			seenAt(pos),
		];
		expect(new Set(checkAnswers(pos, []))).toEqual(new Set([at('a5'), at('i2')]));
		expect(checkAnswers(pos, trail)).toEqual([at('i2')]);
	});
});
