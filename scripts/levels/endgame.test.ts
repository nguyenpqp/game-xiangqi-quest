import { describe, expect, it } from 'vitest';
import { endgameLevels, type Level } from '../../src/game/config/index.ts';
import { parseFen, toFen } from '../../src/game/logic/xiangqi/index.ts';
import { ENDGAME_COUNT, endgameProblems, idOf, mirror } from './endgame.ts';

describe('endgame bank rules', () => {
	// The game walks puzzle, endgame, puzzle...: endgame k of walk c is served at 102 + 2k + 2c * count.
	it('numbers endgame k as the walk serves it, so the proof seeds the bot as the game does', () => {
		expect([idOf(0), idOf(1), idOf(0, 1)]).toEqual([102, 104, 102 + 2 * ENDGAME_COUNT]);
		expect(endgameLevels.length).toBe(ENDGAME_COUNT);
	});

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
		const first = endgameLevels[0] as Level;
		expect(endgameProblems(first, 0)).toEqual([]);
		const changed = { ...first, minMoves: first.minMoves + 1, moveLimit: first.moveLimit + 1 };
		expect(endgameProblems(changed, 0).length).toBeGreaterThan(0);
	}, 30_000);
});
