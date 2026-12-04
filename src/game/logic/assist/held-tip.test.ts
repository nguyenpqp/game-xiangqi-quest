import { describe, expect, it } from 'vitest';
import { endlessLevels, type Level } from '../../config';
import { startRound } from '../round-state';
import { parseMoveKey } from '../xiangqi';
import { heldTip } from './tips';

const at = (iccs: string): number => parseMoveKey(`${iccs}${iccs}`).from;

// A refused move with no reason shown reads as a broken game: the tip says why, and that another move is wanted.
describe('a tap on a move the round refuses because it leaves black held', () => {
	// After a1a8 the General on e9 has no step, and the still Soldier on c6 has black's only legal move.
	const state = startRound({
		...(endlessLevels[0] as Level),
		id: 4,
		fen: '4k4/9/9/2p6/9/9/9/9/R4R3/3K5 w - - 0 1',
	});

	it('names the reason on the refused square only', () => {
		expect(heldTip(state, at('a1'), at('a8'))).toEqual({ key: 'assist.why.held' });
		expect(heldTip(state, at('a1'), at('a7'))).toBeNull();
		expect(heldTip(state, at('a1'), at('b2'))).toBeNull();
	});

	it('names it for a piece only when each of its moves is refused', () => {
		// The General on e9 is boxed already. The Soldier's one step keeps it so; a Chariot can lift the box.
		const boxed = startRound({
			...(endlessLevels[0] as Level),
			id: 4,
			fen: '4k4/R8/9/2p6/9/9/8P/9/5R3/3K5 w - - 0 1',
		});
		expect(heldTip(boxed, at('i3'))).toEqual({ key: 'assist.why.held' });
		expect(heldTip(boxed, at('a8'))).toBeNull();
		expect(heldTip(state, at('a1'))).toBeNull();
	});
});
