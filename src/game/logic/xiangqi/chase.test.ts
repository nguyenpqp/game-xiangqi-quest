import { describe, expect, it } from 'vitest';
import { chasedBy } from './chase';
import { parseFen, parseMoveKey } from './fen';

const at = (iccs: string): number => parseMoveKey(`${iccs}${iccs}`).from;
const chased = (fen: string, key: string): number[] => chasedBy(parseFen(fen), parseMoveKey(key));

// The chase rule bans only a real threat to win a piece: a guarded piece, a trade or a check is no chase.
describe('chasedBy', () => {
	it('names a loose Horse a Chariot newly attacks', () => {
		expect(chased('4k4/9/2n6/9/9/9/9/9/9/1R1K5 w', 'b0c0')).toEqual([at('c7')]);
	});

	it('names a piece a line opened by another move newly lets a Chariot attack', () => {
		expect(chased('4k4/9/n8/9/9/9/9/9/N8/R2K5 w', 'a1b3')).toEqual([at('a7')]);
	});

	// A side in check has no legal capture but the answer to the check: its old threats are still not new.
	it('names nothing the mover attacked before while in check', () => {
		expect(chased('3k5/9/n8/9/4r4/9/9/9/9/R3K4 w', 'e0f0')).toEqual([]);
	});

	// An escape from check that also frees a pinned Chariot gives it a real new attack.
	it('names a loose Horse a pinned Chariot attacks once the General steps out of check and the pin', () => {
		expect(chased('5k3/9/4r4/9/9/9/9/n3R4/6n2/4K4 w', 'e0d0')).toEqual([at('a2')]);
	});

	// A block that frees a pinned Chariot gives it a real new attack.
	it('names a loose Horse a Chariot attacks once a block frees it from a pin', () => {
		expect(chased('3k5/9/4r4/9/9/9/2N6/n3R4/9/4K4 w', 'c3e4')).toEqual([at('a2')]);
	});

	it('names nothing when the Horse has a guard', () => {
		expect(chased('2r1k4/9/2n6/9/9/9/9/9/9/1R1K5 w', 'b0c0')).toEqual([]);
	});

	// A Cannon or a Horse wins a Chariot even when the Chariot has a guard.
	it('names a guarded Chariot a Cannon attacks', () => {
		expect(chased('4k4/4n4/2r6/9/9/9/2P6/9/9/1C1K5 w', 'b0c0')).toEqual([at('c7')]);
	});

	// Two Chariots that face each other offer a trade.
	it('names nothing when the target can take the attacker', () => {
		expect(chased('4k4/9/2r6/9/9/9/9/9/9/1R1K5 w', 'b0c0')).toEqual([]);
	});

	it('names no Soldier on its own half, and one across the river', () => {
		expect(chased('4k4/9/9/2p6/9/9/9/9/9/1R1K5 w', 'b0c0')).toEqual([]);
		expect(chased('4k4/9/9/9/9/2p6/9/9/9/1R1K5 w', 'b0c0')).toEqual([at('c4')]);
	});

	// As in the real rules, the General and the Soldiers may attack forever.
	it('names nothing a Soldier or the General attacks', () => {
		expect(chased('4k4/9/2n6/1P7/9/9/9/9/9/3K5 w', 'b6c6')).toEqual([]);
		expect(chased('4k4/9/9/9/9/9/9/3n5/9/3K5 w', 'd0d1')).toEqual([]);
	});

	// A check outranks a chase: the move is a check, and judged as one.
	it('names nothing when the move gives check', () => {
		expect(chased('n3k4/9/9/9/9/9/9/9/9/1R1K5 w', 'b0b9')).toEqual([]);
	});
});
