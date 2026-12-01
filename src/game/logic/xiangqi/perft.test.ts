import { describe, expect, it } from 'vitest';
import {
	applyMove,
	attackedBy,
	inCheck,
	legalMoves,
	opponent,
	type Position,
	parseFen,
	type Side,
	START_FEN,
} from './index';

function perft(pos: Position, depth: number): number {
	if (depth === 0) return 1;
	let total = 0;
	for (const m of legalMoves(pos)) total += perft(applyMove(pos, m).position, depth - 1);
	return total;
}

/** Slow reference: an enemy piece attacks the general, or the two generals face on an open file. */
function inCheckSlow(pos: Position, side: Side): boolean {
	const general = pos.board.findIndex((p) => p?.side === side && p.kind === 'general');
	const other = pos.board.findIndex((p) => p?.side === opponent(side) && p.kind === 'general');
	if (attackedBy(pos, opponent(side)).has(general)) return true;
	if (general % 9 !== other % 9) return false;
	const [lo, hi] = general < other ? [general, other] : [other, general];
	for (let sq = lo + 9; sq < hi; sq += 9) if (pos.board[sq]) return false;
	return true;
}

describe('perft from the opening position', () => {
	const start = parseFen(START_FEN);

	it('counts 44, 1920 and 79666 nodes at depth 1, 2 and 3', () => {
		expect(perft(start, 1)).toBe(44);
		expect(perft(start, 2)).toBe(1920);
		expect(perft(start, 3)).toBe(79666);
	});

	it('agrees with the slow check test on every position two plies deep and after', () => {
		let checks = 0;
		let mismatches = 0;
		for (const a of legalMoves(start)) {
			const p1 = applyMove(start, a).position;
			for (const b of legalMoves(p1)) {
				const p2 = applyMove(p1, b).position;
				for (const c of legalMoves(p2)) {
					const p3 = applyMove(p2, c).position;
					for (const side of ['red', 'black'] as const) {
						if (inCheck(p3, side) !== inCheckSlow(p3, side)) mismatches++;
					}
					if (inCheck(p3, 'black')) checks++;
				}
			}
		}
		expect(mismatches).toBe(0);
		expect(checks).toBeGreaterThan(0);
	});

	it('returns the captured piece and passes the turn', () => {
		const pos = parseFen('3k5/9/9/9/9/9/9/9/p8/R3K4 w - - 0 1');
		const { position, captured } = applyMove(pos, { from: 81, to: 72 });
		expect(captured).toEqual({ side: 'black', kind: 'soldier' });
		expect(position.turn).toBe('black');
		expect(position.board[72]).toEqual({ side: 'red', kind: 'chariot' });
		expect(position.board[81]).toBeNull();
		expect(pos.board[72]).toEqual({ side: 'black', kind: 'soldier' });
	});
});
