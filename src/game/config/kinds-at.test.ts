import { describe, expect, it } from 'vitest';
import type { LevelRow } from './curriculum';
import { CURRICULUM } from './curriculum';
import { blackKindsAt, blackMovesAt, captureLevelOf, kindsAt, redKindsAt } from './kinds-at';
import { learnLevelOf } from './rules';

const sorted = (kinds: ReadonlySet<string>): string[] => [...kinds].sort();

// A small table in the shape of the new chapters: the Soldier is met on row 2 and taught in chapter 2.
const TABLE: readonly LevelRow[] = [
	{ id: 1, topic: 'chariot', role: 'learn', rules: ['chariot.move'], moves: 1 },
	{
		id: 2,
		topic: 'chariot',
		role: 'familiar',
		rules: ['chariot.move'],
		moves: 2,
		meets: 'soldier',
	},
	{ id: 3, topic: 'chariot', role: 'learn', rules: ['chariot.capture'], moves: 1 },
	{
		id: 4,
		topic: 'chariot',
		role: 'combine',
		rules: ['chariot.move', 'chariot.capture'],
		moves: 2,
		theme: 'chariot.unguarded',
	},
	{ id: 5, topic: 'chariot', role: 'boss', rules: [], moves: [4, 5], bot: 'flee' },
	{ id: 6, topic: 'soldier', role: 'learn', rules: ['soldier.forward'], moves: 1 },
	{
		id: 7,
		topic: 'soldier',
		role: 'learn',
		rules: ['soldier.forward'],
		moves: 1,
		shows: 'capture',
	},
	{
		id: 8,
		topic: 'soldier',
		role: 'combine',
		rules: ['soldier.forward', 'chariot.move'],
		moves: 2,
		theme: 'soldier.withChariot',
	},
];
const at = kindsAt(TABLE);

// The player must never see on the board, or see move, a black kind the saga has not shown them yet.
describe('the kinds a level lets on the board', () => {
	it('gives red the General and each piece whose chapter has opened', () => {
		expect(sorted(at.redKindsAt(5))).toEqual(['chariot', 'general']);
		expect(sorted(at.redKindsAt(6))).toEqual(['chariot', 'general', 'soldier']);
	});

	it('lets a black kind move only from the first combine row of its chapter', () => {
		expect(sorted(at.blackMovesAt(3))).toEqual(['general']);
		expect(sorted(at.blackMovesAt(4))).toEqual(['chariot', 'general']);
		expect(sorted(at.blackMovesAt(7))).toEqual(['chariot', 'general']);
		expect(sorted(at.blackMovesAt(8))).toEqual(['chariot', 'general', 'soldier']);
	});

	it('holds a met kind on the board from its meet row, still', () => {
		expect(sorted(at.blackKindsAt(1))).toEqual(['general']);
		expect(sorted(at.blackKindsAt(2))).toEqual(['general', 'soldier']);
		expect(sorted(at.blackKindsAt(4))).toEqual(['chariot', 'general', 'soldier']);
	});

	it("finds a piece's capture on its rule or its capture row, and none where the table has none", () => {
		expect(at.captureLevelOf('chariot')).toBe(3);
		expect(at.captureLevelOf('soldier')).toBe(7);
		expect(at.captureLevelOf('horse')).toBeUndefined();
	});

	it('reads the real curriculum: the Chariot and the Cannon capture on their own rules', () => {
		expect(captureLevelOf('chariot')).toBe(learnLevelOf('chariot.capture'));
		expect(captureLevelOf('cannon')).toBe(learnLevelOf('cannon.screen'));
		expect(sorted(redKindsAt(1))).toEqual(['chariot', 'general']);
	});

	it('reads the real curriculum: a black Chariot moves from the first Chariot combine row on', () => {
		const first = CURRICULUM.find((r) => r.role === 'combine' && r.topic === 'chariot')?.id ?? 0;
		expect(blackMovesAt(first).has('chariot')).toBe(true);
		expect(blackMovesAt(first - 1).has('chariot')).toBe(false);
	});

	it('reads the real curriculum: only the Soldier stands still on the board, from its meet row until it moves', () => {
		const met = CURRICULUM.find((r) => r.role === 'familiar' && r.meets === 'soldier')?.id ?? 0;
		const moves = CURRICULUM.find((r) => r.role === 'combine' && r.topic === 'soldier')?.id ?? 0;
		const still = CURRICULUM.flatMap((r) => {
			const kinds = [...blackKindsAt(r.id)].filter((k) => !blackMovesAt(r.id).has(k));
			return kinds.length ? [[r.id, kinds.join()]] : [];
		});
		expect(still).toEqual(Array.from({ length: moves - met }, (_, i) => [met + i, 'soldier']));
	});
});
