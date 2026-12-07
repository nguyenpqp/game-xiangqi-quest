import { describe, expect, it } from 'vitest';
import { type Level, levelById, SAGA_SIZE } from '../../config';
import { type RoundState, startRound } from '../round-state';
import {
	applyMove,
	legalMoves,
	type Position,
	parseFen,
	parseMoveKey,
	type Seen,
	seenAt,
	type Trail,
} from '../xiangqi';
import { checkAnswers as answersOf } from './check-answers';

/** A hand-built trail entry: position `key`, reached by a move that chased nothing. */
const seen = (key: string, check = false): Seen => ({ key, check, chased: [], move: null });

const at = (iccs: string): number => parseMoveKey(`${iccs}${iccs}`).from;
const play = (fen: string, ...keys: string[]) =>
	keys.reduce((pos, key) => applyMove(pos, parseMoveKey(key)).position, parseFen(fen));

/** A round at `position` on level `id`; the default is the saga's last level, where black moves every kind. */
const round = (position: Position, trail: Trail = [], id = SAGA_SIZE): RoundState => ({
	...startRound(levelById(id) as Level),
	position,
	trail,
});
const checkAnswers = (position: Position, trail: Trail = [], id?: number) =>
	answersOf(round(position, trail, id));

// A beginner in check must see every piece that can save the General, not only the General.
describe('checkAnswers', () => {
	it('names the General and the Elephant that blocks, not the Chariot that cannot help (level 7)', () => {
		const pos = play('9/4a4/3k5/9/9/5r3/2R6/9/4K4/6B2 w - - 0 1', 'c3c9', 'f4e4');
		expect(checkAnswers(pos)).toEqual([at('e1'), at('g0')]);
	});

	it('names a piece that captures the attacker', () => {
		const pos = parseFen('3k5/9/9/9/9/9/9/R3r4/9/4K4 w - - 0 1');
		expect(checkAnswers(pos)).toContain(at('a2'));
	});

	it('names nothing when red is not in check or black is to move', () => {
		expect(checkAnswers(parseFen('3k5/9/9/9/9/9/9/9/9/R3K4 w - - 0 1'))).toEqual([]);
		expect(checkAnswers(parseFen('9/9/3k5/9/9/9/9/4r4/9/4K4 b - - 0 1'))).toEqual([]);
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
			seen('a'),
			checked,
			seen('b'),
			seen('c', true),
			seenAt(pos),
		];
		expect(new Set(checkAnswers(pos))).toEqual(new Set([at('a5'), at('i2')]));
		expect(checkAnswers(pos, trail)).toEqual([at('i2')]);
	});

	// The round refuses a move that leaves black held: a ring on that piece would point at a piece that cannot move.
	it('names no piece whose only answer leaves black held', () => {
		// The Chariot can only take the checking Chariot on e2. The black General on d9 then has no step, and the
		// still Soldier on a6 has black's only legal move.
		const pos = parseFen('3k5/4R4/9/p8/9/9/9/R3r4/9/4K4 w - - 0 1');
		expect(checkAnswers(pos)).toContain(at('a2'));
		expect(checkAnswers(pos, [], 9)).not.toContain(at('a2'));
	});
});
