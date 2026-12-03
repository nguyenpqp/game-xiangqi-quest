import { describe, expect, it } from 'vitest';
import { CHAPTERS, chapterOn } from './chapters';
import {
	CURRICULUM,
	type LevelRow,
	learnLevelOf,
	movesRange,
	RULES,
	type RuleId,
	rowOf,
	THEMES,
	taughtBy,
} from './curriculum';
import { sagaLevels } from './levels';

const ids = (rows: readonly LevelRow[]): number[] => rows.map((r) => r.id);
const learnRows = CURRICULUM.filter((r) => r.role === 'learn');
const lo = (r: LevelRow): number => movesRange(r)[0];
const hi = (r: LevelRow): number => movesRange(r)[1];
const rowsOf = (first: number, last: number) => CURRICULUM.slice(first - 1, last);

// The user asked that a total beginner learn one rule at a time: a one-move level to learn it, a short one to practise it.
describe('one rule at a time', () => {
	it('numbers 100 levels, one row each, so a level id finds its row', () => {
		expect(ids(CURRICULUM)).toEqual(Array.from({ length: 100 }, (_, i) => i + 1));
		expect(rowOf(0)).toBeUndefined();
		expect(rowOf(101)).toBeUndefined();
	});

	it('teaches every rule of the Rulebook on one learn level, in the Rulebook order', () => {
		expect(learnRows.map((r) => r.rules)).toEqual(RULES.map((r) => [r.id]));
	});

	it('teaches each rule in its Rulebook chapter, so the Rulebook sends the player there', () => {
		const elsewhere = RULES.filter((r) => rowOf(learnLevelOf(r.id))?.topic !== r.topic);
		expect(elsewhere.map((r) => r.id)).toEqual([]);
	});

	it('makes a learn level one move, and follows it with its practice level of one or two moves', () => {
		for (const row of learnRows) {
			const next = rowOf(row.id + 1);
			expect(movesRange(row), `L${row.id}`).toEqual([1, 1]);
			expect([next?.role, next?.rules], `L${row.id + 1}`).toEqual(['familiar', row.rules]);
			expect(lo(next as LevelRow) >= 1 && hi(next as LevelRow) <= 2, `L${row.id + 1}`).toBe(true);
		}
		const lone = CURRICULUM.filter(
			(r) => r.role === 'familiar' && rowOf(r.id - 1)?.role !== 'learn',
		);
		expect(ids(lone)).toEqual([]);
	});

	it('never shows a rule before the level that teaches it', () => {
		const early = CURRICULUM.filter((r) => r.rules.some((rule) => learnLevelOf(rule) > r.id));
		expect(ids(early)).toEqual([]);
	});

	it('puts each theme on some combine or review level', () => {
		const used = new Set(CURRICULUM.map((r) => ('theme' in r ? r.theme : null)));
		expect(THEMES.filter((t) => !used.has(t))).toEqual([]);
	});

	it('mixes two rules or more on a combine level, none of them twice', () => {
		const combine = CURRICULUM.filter((r) => r.role === 'combine');
		expect(ids(combine.filter((r) => r.rules.length < 2))).toEqual([]);
		expect(ids(CURRICULUM.filter((r) => new Set(r.rules).size !== r.rules.length))).toEqual([]);
	});

	// Each of these rules needs a red move of its own; the Chariot's move and capture can share one.
	it('gives every rule of a level room for its own move within the fewest moves the level accepts', () => {
		const OWN_MOVE: readonly RuleId[] = [
			'cannon.move',
			'cannon.screen',
			'horse.move',
			'soldier.forward',
			'soldier.sideways',
			'elephant.move',
			'advisor.move',
			'general.move',
		];
		const crowded = CURRICULUM.filter((r) => {
			const chariot = r.rules.some((x) => x === 'chariot.move' || x === 'chariot.capture') ? 1 : 0;
			return chariot + r.rules.filter((x) => OWN_MOVE.includes(x)).length > lo(r);
		});
		expect(ids(crowded)).toEqual([]);
	});

	// The generator finds no Advisor-only position past two moves (v2 held its chapter at 2).
	it('keeps every Advisor-only level at two moves or fewer', () => {
		const long = CURRICULUM.filter(
			(r) => r.rules.length > 0 && r.rules.every((x) => x === 'advisor.move') && hi(r) > 2,
		);
		expect(ids(long)).toEqual([]);
	});

	it('teaches check on the Check chapter’s first level and mate on the Mate chapter’s', () => {
		expect(learnLevelOf('check.give')).toBe(chapterOn('check').first);
		expect(learnLevelOf('mate.one')).toBe(chapterOn('mate1').first);
	});

	it('counts as taught exactly the rules whose learn level the player has reached', () => {
		const at = learnLevelOf('horse.leg');
		expect(taughtBy(at).has('horse.leg')).toBe(true);
		expect(taughtBy(at - 1).has('horse.leg')).toBe(false);
		expect(taughtBy(100).size).toBe(RULES.length);
	});
});

// The bot a player meets is the row's: a new bot style is one new thing, so the table must say where it falls.
it('gives every stored saga level the bot its row names, `line` when it names none', () => {
	const off = sagaLevels.filter((l) => l.bot !== (rowOf(l.id)?.bot ?? 'line'));
	expect(off.map((l) => l.id)).toEqual([]);
});

describe('each chapter', () => {
	it('opens on a learn level and closes on one review, then the boss of 4 to 5 moves', () => {
		for (const { topic, first, last } of CHAPTERS) {
			const rows = rowsOf(first, last);
			const end = rows.filter((r) => r.role === 'review' || r.role === 'boss');
			expect(
				rows.map((r) => r.topic),
				`${topic}`,
			).toEqual(rows.map(() => topic));
			expect(rows[0]?.role, `${topic}`).toBe('learn');
			expect(
				end.map((r) => [r.id, r.role]),
				`${topic}`,
			).toEqual([
				[last - 1, 'review'],
				[last, 'boss'],
			]);
			expect(movesRange(rows.at(-1) as LevelRow), `${topic}`).toEqual([4, 5]);
		}
	});

	// Shorter regions would overlap their neighbours' bands on the map.
	it('holds 8 levels or more, none but the boss over 4 moves', () => {
		for (const { topic, first, last } of CHAPTERS) {
			expect(last - first + 1, `${topic}`).toBeGreaterThanOrEqual(8);
			expect(ids(rowsOf(first, last - 1).filter((r) => hi(r) > 4)), `${topic}`).toEqual([]);
		}
	});

	it('reviews a rule of its own before a piece or check boss', () => {
		for (const { topic, first, last } of CHAPTERS.filter((c) => !c.topic.startsWith('mate'))) {
			const own = RULES.filter((r) => r.topic === topic).map((r) => r.id);
			const review = rowOf(last - 1) as LevelRow;
			expect(
				review.rules.some((x) => own.includes(x)),
				`${topic} ${first}`,
			).toBe(true);
		}
	});

	it('never lets a combine level need fewer moves than the combine level before it', () => {
		for (const { topic, first, last } of CHAPTERS) {
			const combine = rowsOf(first, last).filter((r) => r.role === 'combine');
			const down = combine.filter(
				(r, i) =>
					i > 0 &&
					(lo(r) < lo(combine[i - 1] as LevelRow) || hi(r) < hi(combine[i - 1] as LevelRow)),
			);
			expect(ids(down), `${topic}`).toEqual([]);
		}
	});
});
