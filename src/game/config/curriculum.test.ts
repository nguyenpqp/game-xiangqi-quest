import { describe, expect, it } from 'vitest';
import { type BoosterId, boosterLessonAt } from './booster-lessons';
import { CHAPTERS, chapterOn, SAGA_SIZE } from './chapters';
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
import { PICTURE_STAGE, pieceStage } from './piece-stages';

const ids = (rows: readonly LevelRow[]): number[] => rows.map((r) => r.id);
const learnRows = CURRICULUM.filter((r) => r.role === 'learn');
const lo = (r: LevelRow): number => movesRange(r)[0];
const hi = (r: LevelRow): number => movesRange(r)[1];
const rowsOf = (first: number, last: number) => CURRICULUM.slice(first - 1, last);

// The user asked for 112 levels in 10 chapters, one new piece or idea per chapter, in this order; then the
// teaching chapters toward a whole game (draft r12-r13 §2, approved): the Opening, the Middle game, A whole game.
describe('the saga', () => {
	it('numbers 142 levels, one row each, so a level id finds its row', () => {
		expect(ids(CURRICULUM)).toEqual(Array.from({ length: 142 }, (_, i) => i + 1));
		expect(SAGA_SIZE).toBe(142);
		expect(rowOf(0)).toBeUndefined();
		expect(rowOf(143)).toBeUndefined();
	});

	it('runs its chapters in the order and bounds the user settled', () => {
		expect(CHAPTERS.map((c) => [c.topic, c.first, c.last])).toEqual([
			['chariot', 1, 12],
			['soldier', 13, 24],
			['cannon', 25, 36],
			['horse', 37, 50],
			['elephant', 51, 62],
			['advisor', 63, 72],
			['general', 73, 82],
			['check', 83, 92],
			['mate1', 93, 100],
			['mate23', 101, 112],
			['opening', 113, 122],
			['middle', 123, 132],
			['game', 133, 142],
		]);
		expect(ids(CURRICULUM.filter((r) => r.role === 'boss'))).toEqual([
			12, 24, 36, 50, 62, 72, 82, 92, 100, 112, 122, 132, 142,
		]);
	});
});

// The user asked that a total beginner learn one rule at a time: a one-move level to learn it, a short one to practise it.
describe('one rule at a time', () => {
	it('teaches every rule of the Rulebook on one learn level, in the Rulebook order', () => {
		const rules = learnRows.filter((r) => !r.shows).map((r) => r.rules);
		expect(rules).toEqual(RULES.map((r) => [r.id]));
	});

	it('teaches each rule in its Rulebook chapter, so the Rulebook sends the player there', () => {
		const elsewhere = RULES.filter((r) => rowOf(learnLevelOf(r.id))?.topic !== r.topic);
		expect(elsewhere.map((r) => r.id)).toEqual([]);
	});

	// Check, then take is one idea of two moves: the check, and the capture it sets up (draft r12-r13 §2.4).
	it('makes a learn level one move, and follows it with its practice level of one or two moves', () => {
		for (const row of learnRows) {
			const next = rowOf(row.id + 1);
			const practice = next?.role === 'familiar' ? [next.rules, next.shows] : [];
			const moves = row.rules[0] === 'mid.checkTake' ? 2 : 1;
			expect(movesRange(row), `L${row.id}`).toEqual([moves, moves]);
			expect(practice, `L${row.id + 1}`).toEqual([row.rules, row.shows]);
			expect(lo(next as LevelRow) >= 1 && hi(next as LevelRow) <= 2, `L${row.id + 1}`).toBe(true);
		}
		const lone = CURRICULUM.filter(
			(r) => r.role === 'familiar' && rowOf(r.id - 1)?.role !== 'learn',
		);
		expect(ids(lone)).toEqual([]);
	});

	it('teaches a piece its capture only after its move', () => {
		const early = learnRows.filter((r) => r.shows && learnLevelOf(r.rules[0] as RuleId) > r.id);
		expect(ids(early)).toEqual([]);
	});

	it('never shows a rule before the level that teaches it', () => {
		const early = CURRICULUM.filter((r) => r.rules.some((rule) => learnLevelOf(rule) > r.id));
		expect(ids(early)).toEqual([]);
	});

	it('puts each theme on some combine or review level', () => {
		const used = new Set(CURRICULUM.map((r) => ('theme' in r ? r.theme : null)));
		expect(THEMES.filter((t) => !used.has(t))).toEqual([]);
	});

	// A row played out against the bot shows no rule by a stored line: it has none.
	it('mixes two rules or more on a combine level with a stored line, none of them twice', () => {
		const combine = CURRICULUM.filter((r) => r.role === 'combine' && !r.play);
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
		expect(taughtBy(SAGA_SIZE).size).toBe(RULES.length);
	});
});

// The user asked that each level bring at most one new thing: a rule, a met kind, a booster, a card or a bot style.
describe('one new thing per level', () => {
	const BOOSTERS: readonly BoosterId[] = ['hint', 'undo', 'scan'];
	const picturesAt = CURRICULUM.find((r) => pieceStage(r.id) !== PICTURE_STAGE)?.id;
	const bots = CURRICULUM.map((r) => [r.bot ?? 'line', r.id] as const);
	const firstBot = new Map([...bots].reverse());
	const newThings = (r: LevelRow): string[] => [
		...(r.role === 'learn' ? [`learn ${r.rules[0]}`] : []),
		...(r.role === 'familiar' && r.meets ? [`meet ${r.meets}`] : []),
		...BOOSTERS.filter((b) => boosterLessonAt(b) === r.id),
		...(r.id === picturesAt ? ['pictures'] : []),
		...(r.bot && firstBot.get(r.bot) === r.id ? [`bot ${r.bot}`] : []),
	];

	it('declares at most one new thing on each row', () => {
		const busy = CURRICULUM.filter((r) => newThings(r).length > 1);
		expect(busy.map((r) => [r.id, newThings(r)])).toEqual([]);
	});

	it('meets the Soldier early on one practice level, and every other kind in its own chapter', () => {
		const meets = CURRICULUM.flatMap((r) =>
			r.role === 'familiar' && r.meets ? [[r.id, r.meets]] : [],
		);
		expect(meets).toEqual([[2, 'soldier']]);
	});

	it('shows the Pictures card on L4, a practice level', () => {
		expect([picturesAt, rowOf(4)?.role]).toEqual([4, 'familiar']);
	});

	it('first plays each bot style on a combine row, never a review or a boss', () => {
		expect(Object.fromEntries(firstBot)).toEqual({ line: 1, flee: 22, fight: 95 });
		expect([rowOf(22)?.role, rowOf(95)?.role]).toEqual(['combine', 'combine']);
	});
});

describe('each chapter', () => {
	// A whole game teaches no rule: it opens on the endgames that bring its round.
	it('opens on a learn level and closes on one review, then the boss', () => {
		for (const { topic, first, last } of CHAPTERS) {
			const rows = rowsOf(first, last);
			const end = rows.filter((r) => r.role === 'review' || r.role === 'boss');
			expect(
				rows.map((r) => r.topic),
				`${topic}`,
			).toEqual(rows.map(() => topic));
			expect(rows[0]?.role, `${topic}`).toBe(topic === 'game' ? 'combine' : 'learn');
			expect(
				end.map((r) => [r.id, r.role]),
				`${topic}`,
			).toEqual([
				[last - 1, 'review'],
				[last, 'boss'],
			]);
		}
	});

	// The user asked for bosses of 4 to 5 moves, a mate in 2 after Mate in 1, and a mate in 3 at the end.
	it('gives each boss its moves and its bot: still prey in chapter 1, running prey to Check, a fight at mate', () => {
		const bosses = CHAPTERS.map((c) => rowOf(c.last) as LevelRow);
		expect(bosses.map((r) => [r.topic, movesRange(r), r.bot])).toEqual([
			['chariot', [4, 5], undefined],
			['soldier', [4, 5], 'flee'],
			['cannon', [4, 5], 'flee'],
			['horse', [4, 5], 'flee'],
			['elephant', [4, 5], 'flee'],
			['advisor', [4, 5], 'flee'],
			['general', [4, 5], 'flee'],
			['check', [4, 5], 'flee'],
			['mate1', [2, 2], 'fight'],
			['mate23', [3, 3], 'fight'],
			['opening', [3, 3], 'fight'],
			['middle', [3, 3], 'fight'],
			['game', [40, 40], undefined],
		]);
	});

	it('asks no more moves on a level than its boss asks at fewest', () => {
		for (const { topic, first, last } of CHAPTERS) {
			const boss = lo(rowOf(last) as LevelRow);
			expect(ids(rowsOf(first, last - 1).filter((r) => hi(r) > boss)), `${topic}`).toEqual([]);
		}
	});

	// Shorter regions would overlap their neighbours' bands on the map.
	it('holds 8 levels or more', () => {
		for (const { topic, first, last } of CHAPTERS)
			expect(last - first + 1, `${topic}`).toBeGreaterThanOrEqual(8);
	});

	it('reviews a rule of its own before a piece or check boss', () => {
		for (const { topic, first, last } of CHAPTERS.filter(
			(c) => !c.topic.startsWith('mate') && c.topic !== 'game',
		)) {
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
			const down = combine.filter((r, i) => i > 0 && lo(r) < lo(combine[i - 1] as LevelRow));
			expect(ids(down), `${topic}`).toEqual([]);
		}
	});
});
