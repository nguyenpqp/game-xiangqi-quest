import { describe, expect, it } from 'vitest';
import {
	applyMove,
	legalMoves,
	moveKey,
	type Position,
	parseFen,
	parseMoveKey,
	refusalOf,
	SQUARES,
	START_FEN,
	safetyRefusals,
} from './index';

const why = (fen: string, key: string) => refusalOf(parseFen(fen), parseMoveKey(key));

/** Level 17 as it stood: black's line move e7d7 pins the red Cannon on d4 by the facing rule alone. */
function oldSeventeen() {
	let pos = parseFen('9/9/4k3b/2P6/6N2/3C2p2/9/9/3K5/9 w - - 0 1');
	for (const key of ['g5e4', 'e7d7']) pos = applyMove(pos, parseMoveKey(key)).position;
	return pos;
}

// A beginner told only "no" cannot learn: each refused move must name the one rule that refuses it.
describe('why a move is refused', () => {
	it('allows a legal move', () => {
		expect(why('3k5/9/9/9/9/9/9/9/9/R3K4 w - - 0 1', 'a0a5')).toBeNull();
	});

	it('names the facing Generals when nothing else forbids the move', () => {
		expect(refusalOf(oldSeventeen(), parseMoveKey('d4c4'))).toBe('facing');
		expect(refusalOf(oldSeventeen(), parseMoveKey('d4d3'))).toBeNull();
		expect(why('4k4/9/9/9/9/9/9/9/4N4/4K4 w - - 0 1', 'e1d3')).toBe('facing');
		expect(why('4k4/9/9/9/9/9/9/9/9/3K5 w - - 0 1', 'd0e0')).toBe('facing');
	});

	it('names the General left attacked, not the facing rule, when a black piece attacks it', () => {
		expect(why('4k4/9/9/9/4r4/9/9/9/4N4/4K4 w - - 0 1', 'e1d3')).toBe('selfCheck');
		expect(why('3k5/9/9/9/9/9/9/9/9/R3Kr3 w - - 0 1', 'a0a5')).toBe('selfCheck');
	});

	it('names the piece rule a move breaks', () => {
		const cases: [string, string, string][] = [
			['3k5/9/9/9/9/9/2P6/2N6/9/4K4 w - - 0 1', 'c2d4', 'horseLeg'],
			['3k5/9/9/9/9/9/9/9/3P5/2B1K4 w - - 0 1', 'c0e2', 'elephantEye'],
			['3k5/9/9/9/9/2B6/9/9/9/4K4 w - - 0 1', 'c4e6', 'river'],
			['3k5/9/9/9/9/9/9/9/9/3AK4 w - - 0 1', 'd0c1', 'palace'],
			['3k5/9/9/9/9/9/9/9/9/5K3 w - - 0 1', 'f0g0', 'palace'],
			['3k5/9/9/9/9/9/4P4/9/9/3K5 w - - 0 1', 'e3d3', 'soldierSideways'],
			['3k5/9/9/9/9/9/4P4/9/9/3K5 w - - 0 1', 'e3e2', 'soldierBack'],
			['3k5/9/9/4P4/9/9/9/9/9/3K5 w - - 0 1', 'e6e5', 'soldierBack'],
			['3k5/9/9/9/r8/9/9/9/9/C2K5 w - - 0 1', 'a0a5', 'cannonScreen'],
			['3k5/9/9/9/r8/9/P8/P8/9/C2K5 w - - 0 1', 'a0a5', 'cannonScreen'],
			['3k5/9/9/9/9/9/P8/9/9/C2K5 w - - 0 1', 'a0a5', 'cannonJump'],
			['3k5/9/9/9/9/9/P8/9/9/R2K5 w - - 0 1', 'a0a5', 'blocked'],
			['3k5/9/9/9/9/9/9/9/9/R2K5 w - - 0 1', 'a0b1', 'shape'],
			['3k5/9/9/9/9/9/9/9/9/R2K5 w - - 0 1', 'a0d0', 'ownPiece'],
		];
		for (const [fen, key, reason] of cases) expect([key, why(fen, key)]).toEqual([key, reason]);
	});

	it('lists every move the General safety alone forbids', () => {
		const pinned = safetyRefusals(oldSeventeen()).filter((r) => r.why === 'facing');
		expect(pinned.map((r) => moveKey(r.move)).sort()).toEqual(['d4a4', 'd4b4', 'd4c4', 'd4g4']);
	});

	// The tip must never call a legal move refused, nor stay silent on one the board forbids.
	it('refuses exactly the moves the move generator leaves out', () => {
		const positions: Position[] = [
			parseFen(START_FEN),
			oldSeventeen(),
			parseFen('4k4/9/9/9/4r4/9/9/9/4N4/4K4 w - - 0 1'),
			parseFen('3k5/9/9/9/r8/9/P8/P8/2N6/C2KB4 w - - 0 1'),
			parseFen('3k5/9/2c6/4P4/9/2B6/4P4/9/3A5/4K4 w - - 0 1'),
		];
		const wrong: string[] = [];
		for (const pos of positions) {
			const legal = new Set(legalMoves(pos).map(moveKey));
			for (let from = 0; from < SQUARES; from++) {
				if (pos.board[from]?.side !== pos.turn) continue;
				for (let to = 0; to < SQUARES; to++) {
					const key = moveKey({ from, to });
					if (to !== from && (refusalOf(pos, { from, to }) === null) !== legal.has(key))
						wrong.push(key);
				}
			}
		}
		expect(wrong).toEqual([]);
	});
});
