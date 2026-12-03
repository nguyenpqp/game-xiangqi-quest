import { describe, expect, it } from 'vitest';
import { WELCOME_LEVEL } from '../../config';
import {
	applyMove,
	attackedBy,
	legalMoves,
	type Move,
	moveKey,
	outcome,
	parseFen,
	parseMoveKey,
} from '../xiangqi';
import {
	CHARIOT_ATTACKED,
	HANGING_CHARIOT,
	levelOf,
	MATE_IN_ONE,
	MIDDLE_GAME,
	POISONED_SOLDIER,
} from './fixtures';
import { chooseMoveSync, createBot } from './index';

const fight = (fen: string, budget?: number): string =>
	moveKey(chooseMoveSync(levelOf('fight'), parseFen(fen), [], { seed: 1, budget }));

describe('fight', () => {
	it('gives mate in one', () => {
		const pos = parseFen(MATE_IN_ONE);
		const move = chooseMoveSync(levelOf('fight'), pos, [], { seed: 1 });
		expect(outcome(applyMove(pos, move).position)).toBe('checkmate');
	});

	// 400 stops the search part way through an iteration; the default lets it finish deeper ones.
	it.each([400, 2_000, undefined])('wins a hanging chariot (budget %s)', (budget) => {
		expect(fight(HANGING_CHARIOT, budget)).toBe('a9a3');
	});

	it.each([400, 2_000, undefined])(
		'does not trade its chariot for a soldier (budget %s)',
		(budget) => {
			expect(fight(POISONED_SOLDIER, budget)).not.toBe('a9a3');
		},
	);
});

describe('flee', () => {
	// a5a0 would also be safe, but it takes the red chariot: a fleeing bot only runs.
	it('moves an attacked piece to a safe square, and takes nothing', () => {
		const pos = parseFen(CHARIOT_ATTACKED);
		for (const seed of [1, 2, 3, 4, 5]) {
			const { position: after, captured } = applyMove(
				pos,
				chooseMoveSync(levelOf('flee'), pos, [], { seed }),
			);
			const attacked = attackedBy(after, 'red');
			const exposed = after.board.some((p, sq) => p?.side === 'black' && attacked.has(sq));
			expect([exposed, captured], `seed ${seed}`).toEqual([false, null]);
		}
	});
});

describe('line', () => {
	// The search does not pick i9i8 here, so playing it shows the reply comes from the solution.
	const level = levelOf('line', ['a0a1', 'i9i8', 'a1a2']);
	const pos = applyMove(parseFen(MIDDLE_GAME.replace(' b ', ' w ')), parseMoveKey('a0a1')).position;

	it('plays the stored reply when the history follows the solution', () => {
		const run = createBot(level, pos, ['a0a1'], { seed: 1 });
		expect(moveKey(run.step(1) as Move)).toBe('i9i8');
		expect(run.nodes).toBe(0);
	});

	it('searches for a legal defence once the player leaves the solution', () => {
		const move = moveKey(chooseMoveSync(level, pos, ['i0i1'], { seed: 1 }));
		expect(legalMoves(pos).map(moveKey)).toContain(move);
		expect(move).not.toBe('i9i8');
	});
});

describe('black kinds the player has not learned', () => {
	// Chapter 1: the player meets the black Soldier before its rules, so it must stand still while the General can step.
	const CHAPTER_1 = 4;
	// The Soldier on c6 can take the red Chariot on c5; the General can step to e8 or f9.
	const SOLDIER_TAKES = '4k4/9/9/2p6/2R6/9/9/9/9/3K5 b - - 0 1';
	// The General on e9 has no legal step: the Chariots hold rank 8 and file f, the red General holds file d.
	const GENERAL_BOXED = '4k4/R8/9/2p6/9/9/9/9/5R3/3K5 b - - 0 1';
	const seeds = Array.from({ length: 50 }, (_, i) => i + 1);

	it.each(['line', 'flee'] as const)('%s: a Soldier never moves while the General can', (style) => {
		const pos = parseFen(SOLDIER_TAKES);
		const level = levelOf(style, [], CHAPTER_1);
		for (const seed of seeds) {
			const move = moveKey(chooseMoveSync(level, pos, [], { seed }));
			expect(move, `seed ${seed}`).toMatch(/^e9/);
		}
	});

	it.each(['line', 'flee', 'fight'] as const)(
		'%s: the Soldier moves when the General cannot',
		(style) => {
			const move = chooseMoveSync(levelOf(style, [], CHAPTER_1), parseFen(GENERAL_BOXED), [], {
				seed: 1,
			});
			expect(moveKey(move)).toBe('c6c5');
		},
	);

	it('lets the same Soldier take once its chapter teaches it to move', () => {
		const move = chooseMoveSync(levelOf('line'), parseFen(SOLDIER_TAKES), [], { seed: 1 });
		expect(moveKey(move)).toBe('c6c5');
	});

	// An endgame or a full game plays every kind from its first move, whatever its id.
	it.each(['endgame', 'match'] as const)('%s: the Chariot still takes on a low id', (kind) => {
		const level = { ...levelOf(3, [], CHAPTER_1), kind };
		expect(moveKey(chooseMoveSync(level, parseFen(HANGING_CHARIOT), [], { seed: 1 }))).toBe('a9a3');
	});

	it('keeps the black Chariot still on the welcome when red leaves its one move', () => {
		const after = applyMove(parseFen(WELCOME_LEVEL.fen), parseMoveKey('a0a1')).position;
		const move = chooseMoveSync(WELCOME_LEVEL, after, ['a0a1'], { seed: 1 });
		expect(moveKey(move)).toMatch(/^d9/);
	});
});

describe('every style', () => {
	// budget.test.ts repeats fight and flee runs with one seed; this covers the off-line search.
	it('line: the same seed gives the same move', () => {
		const pos = parseFen(MIDDLE_GAME);
		const first = chooseMoveSync(levelOf('line'), pos, [], { seed: 7 });
		expect(chooseMoveSync(levelOf('line'), pos, [], { seed: 7 })).toEqual(first);
	});

	it('flee: other seeds pick other moves among equally safe ones', () => {
		const picks = new Set(
			[1, 2, 3, 4, 5, 6, 7, 8].map((seed) =>
				moveKey(chooseMoveSync(levelOf('flee'), parseFen(CHARIOT_ATTACKED), [], { seed })),
			),
		);
		expect(picks.size).toBeGreaterThan(1);
	});

	it('refuses a position where the side to move has no legal move', () => {
		const mated = applyMove(parseFen(MATE_IN_ONE), parseMoveKey('i9i0')).position;
		expect(() => createBot(levelOf('fight'), mated, [], { seed: 1 })).toThrow('no legal move');
	});
});
