import { describe, expect, it } from 'vitest';
import {
	type Level,
	type LevelRow,
	levelById,
	PLAYOUT_FROM,
	rowOf,
} from '../../src/game/config/index.ts';
import { parseFen, toFen } from '../../src/game/logic/xiangqi/index.ts';
import { type EndgameSpec, endgameProblems, mirror, sagaSpec } from './endgame.ts';

describe('endgame bank rules', () => {
	// The black-threat check asks the solver, which only plays red, about black's chances.
	it('mirrors a position into the same one with colours swapped, red to move', () => {
		const pos = parseFen('3k1a3/4a4/b8/9/3PC4/9/2c6/3A5/4K2R1/5A3 w - - 0 1');
		const kinds = (p: typeof pos, side: string) =>
			p.board.flatMap((x) => (x?.side === side ? [x.kind] : [])).sort();
		expect(kinds(mirror(pos), 'red')).toEqual(kinds(pos, 'black'));
		expect(toFen(mirror(pos))).not.toBe(toFen(pos));
		expect(mirror(mirror(pos)).board).toEqual(pos.board);
	});

	it('passes the first stored start and flags one whose minMoves no longer matches its play-outs', () => {
		const first = levelById(PLAYOUT_FROM) as Level;
		const spec = sagaSpec(rowOf(PLAYOUT_FROM) as LevelRow) as EndgameSpec;
		expect(endgameProblems(first, spec)).toEqual([]);
		const changed = { ...first, minMoves: first.minMoves + 1, moveLimit: first.moveLimit + 1 };
		expect(endgameProblems(changed, spec).length).toBeGreaterThan(0);
	}, 30_000);
});
