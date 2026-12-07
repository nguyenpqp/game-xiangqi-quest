import { expect, it } from 'vitest';
import { matchOf } from '../../config';
import { playMove, type RoundState, startRound } from '../round-state';
import { parseMoveKey } from '../xiangqi';
import { RoundTipRules, tapTip } from './tips';

/** Red's Chariot follows a loose black Horse between c7 and a6, up to red's third same chase (a0c0). */
const CHASE_FEN = '4k4/9/2n6/9/9/9/9/9/9/1R1K5 w';
const CHASE_LINE = ['b0c0', 'c7a6', 'c0a0', 'a6c7', 'a0c0', 'c7a6', 'c0a0', 'a6c7'];

const at = (iccs: string): number => parseMoveKey(`${iccs}${iccs}`).from;

const sketch = (line: readonly string[]): RoundState =>
	line.reduce(
		(state, key) => playMove(state, parseMoveKey(key)),
		startRound({ ...matchOf(143, { rung: 1 }), fen: CHASE_FEN }),
	);

// A player who chases one piece to and fro must hear, before the third time, that it will be refused, and why.
it('warns at the second same chase, and names the ban on a tap at the third', () => {
	const rules = new RoundTipRules();
	rules.onMove(
		sketch(CHASE_LINE.slice(0, 4)).position,
		parseMoveKey('a0c0'),
		sketch(CHASE_LINE.slice(0, 5)).trail,
	);
	expect(rules.queue.current?.key).toBe('assist.repeat.perpetualChase');
	const { position, trail } = sketch(CHASE_LINE);
	expect(tapTip(position, at('a0'), at('c0'), trail)).toEqual({
		key: 'assist.why.perpetualChase',
	});
});
