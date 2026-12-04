import { describe, expect, it } from 'vitest';
import type { Kind } from '../logic/xiangqi';
import { chapterOn } from './chapters';
import type { LevelRow } from './curriculum';
import { CURRICULUM } from './curriculum';
import {
	blackKindsAt,
	blackMovesAt,
	captureLevelOf,
	kindsAt,
	redKindsAt,
	twinAt,
} from './kinds-at';
import { learnLevelOf } from './rules';

const sorted = (kinds: ReadonlySet<string>): string[] => [...kinds].sort();
const firstOf = (test: (r: LevelRow) => boolean) => CURRICULUM.find(test)?.id ?? 0;
const movesFrom = (kind: Kind) => firstOf((r) => r.role === 'combine' && r.topic === kind);
const span = (from: number, to: number) => Array.from({ length: to - from }, (_, i) => from + i);
const four = (kind: Kind, first: number) => [0, 1, 2, 3].map((i) => `${kind} ${first + i}`);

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

	it('reads the real curriculum: the met Soldier and each twin stand still until their kind moves', () => {
		const still = new Map<Kind, number[]>();
		for (const { id } of CURRICULUM)
			for (const kind of blackKindsAt(id))
				if (!blackMovesAt(id).has(kind)) still.set(kind, [...(still.get(kind) ?? []), id]);
		const met = firstOf((r) => r.role === 'familiar' && r.meets === 'soldier');
		const twins: Kind[] = ['cannon', 'horse', 'elephant', 'advisor'];
		expect(Object.fromEntries(still)).toEqual({
			soldier: span(met, movesFrom('soldier')),
			...Object.fromEntries(twins.map((k) => [k, span(chapterOn(k).first, movesFrom(k))])),
		});
	});

	// The user (R17): the player learns the black character beside the red one, while the picture is large.
	it('reads the real curriculum: a twin stands on the first 4 rows of the Cannon, Horse, Elephant and Advisor chapters', () => {
		const rows = CURRICULUM.flatMap(({ id }) => {
			const kind = twinAt(id);
			return kind ? [`${kind} ${id}`] : [];
		});
		expect(rows).toEqual([
			...four('cannon', 25),
			...four('horse', 37),
			...four('elephant', 51),
			...four('advisor', 63),
		]);
	});
});
