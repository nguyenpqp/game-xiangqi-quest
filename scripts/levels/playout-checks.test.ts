import { describe, expect, it } from 'vitest';
import {
	CURRICULUM,
	type Level,
	type LevelRow,
	matchOf,
	sagaLevels,
	type Topic,
} from '../../src/game/config/index.ts';
import { boardProblems, ledger, ledgerProblems } from './board-checks.ts';

function roleRow(role: LevelRow['role'], topic: Topic): LevelRow {
	const row = CURRICULUM.find((r) => r.role === role && r.topic === topic);
	if (!row) throw new Error(`no row ${role} of ${topic}`);
	return row;
}
const problems = (lvl: Level, row: LevelRow): string[] => [...boardProblems(lvl, row)];

describe('ledger: the play-outs of A whole game', () => {
	// Draft r12-r13 §2.5: a round kind is a new thing, the repeat rules another, and a Strength or a rung is neither.
	it('counts the first endgame, the repeat rules and the first full game, one on each level', () => {
		const things = ledger(sagaLevels);
		expect([133, 134, 135, 136, 137].map((id) => things.get(id))).toEqual([
			['the endgame round'],
			['the repeat rules'],
			[],
			['the match round'],
			[],
		]);
	});

	it('refuses a round kind first used on a boss row', () => {
		const boss = roleRow('boss', 'game').id;
		const bank = [matchOf(boss, { rung: 1 })];
		expect([...ledgerProblems(bank)].map((p) => p.problem)).toContain(
			'a boss row is the first use of the match round',
		);
	});
});

// A play-out's level must be the round its row names: the stuck rule and the Hint read the bot from it.
it("refuses a play-out whose round kind or bot is not its row's", () => {
	const at = roleRow('review', 'game');
	expect(problems(matchOf(at.id, { rung: 1 }), at)).toEqual(['its bot plays 1, its row 3']);
	const endgame = sagaLevels.find((l) => l.kind === 'endgame') as Level & { kind: 'endgame' };
	expect(problems({ ...endgame, id: at.id, bot: 3 }, at)).toEqual([
		"its round is endgame, its row's match",
	]);
});
