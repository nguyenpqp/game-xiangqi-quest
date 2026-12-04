import { describe, expect, it } from 'vitest';
import {
	type Kind,
	legalMoves,
	parseFen,
	parseMoveKey,
	rankOf,
} from '../../src/game/logic/xiangqi/index.ts';
import { drill } from './beginner.ts';
import { homeOf, place } from './board.ts';
import { type Cast, castAt, homeIn, replyRank } from './cast.ts';
import { CHARIOT } from './course/chariot.ts';
import { bossRecipe } from './mates.ts';
import { twoPrey } from './motifs.ts';
import { jobs, sagaRecipe } from './plan.ts';
import { type Layout, type Lessoned, piece, type Recipe } from './recipe.ts';
import { rngOf, seedOf } from './rng.ts';
import { Solver } from './solver.ts';

const sq = (iccs: string): number => parseMoveKey(`${iccs}${iccs}`).from;

/** Chapter 1 once black's Chariot may move: red General and Chariots, black General, Chariots and still Soldiers. */
const CHAPTER_1 = castAt(7);

const draws = (layout: Lessoned['layout'], cast: Cast): Layout[] =>
	Array.from({ length: 2000 }, (_, i) => layout(rngOf(seedOf(`cast-${i}`)), cast)).flatMap(
		(l) => l ?? [],
	);

const course = (key: keyof typeof CHARIOT): Lessoned['layout'] => (CHARIOT[key] as Lessoned).layout;

// Each id-blind kind list, reached through a draw that uses it.
const LISTS: Record<string, Lessoned['layout']> = {
	TARGETS: drill({ goal: 'capture', mover: 'chariot' }).layout,
	'STUCK and black WALLS': drill({ goal: 'capture', mover: 'chariot', stuck: true, walls: [0, 1] })
		.layout,
	SCREENS: drill({ goal: 'capture', mover: 'chariot', screen: 'black' }).layout,
	GUARDS: drill({ goal: 'capture', mover: 'chariot', guards: 1 }).layout,
	INVADERS: course('learn:chariot.block'),
	ANY: course('familiar:chariot.block'),
	corner: course('learn:chariot.capture'),
	guardedBait: course('chariot.unguarded'),
};

/** The ranks a lone black Soldier starts on at level `id`. */
const ranks = (id: number) =>
	Array.from({ length: 200 }, (_, i) => {
		const placed = place(rngOf(i), [piece('black', 'soldier')], (s, k) => homeIn(castAt(id), s, k));
		return rankOf(placed?.at[0] as number);
	});

describe('the kinds a row lets on its board', () => {
	// The row checks refuse a kind before its chapter or its meeting; a draw of one is a wasted attempt.
	it.each(Object.entries(LISTS))(
		'a chapter 1 draw from %s holds only the General, Chariots and Soldiers',
		(_, layout) => {
			const made = draws(layout, CHAPTER_1);
			expect(made.length).toBeGreaterThan(0);
			for (const p of made.flatMap((l) => l.pieces))
				expect(CHAPTER_1[p.side].has(p.kind), `${p.side} ${p.kind}`).toBe(true);
		},
	);

	it("leaves out a boss's black kind the row does not allow yet", () => {
		const cast = castAt(24);
		const black = draws(bossRecipe('soldier').layout, cast).flatMap((l) =>
			l.pieces.filter((p) => p.side === 'black').map((p) => p.kind),
		);
		expect(new Set(black)).toEqual(new Set(['general', 'soldier']));
	});

	it('makes no layout when a list has no kind the row allows', () => {
		expect(
			draws(drill({ goal: 'capture', mover: 'chariot', walls: [1, 0] }).layout, CHAPTER_1),
		).toEqual([]);
		expect(
			draws(
				drill({ goal: 'capture', motif: (r, c) => twoPrey(r, c, 'chariot') }).layout,
				CHAPTER_1,
			),
		).toEqual([]);
	});

	// SPEC §4.3: a kind met early but not yet free to move must not start across the river.
	it("keeps a black Soldier on black's half until black Soldiers may move", () => {
		expect(Math.max(...ranks(20))).toBeLessThanOrEqual(4);
		expect(Math.max(...ranks(21))).toBeGreaterThan(4);
		expect(homeIn(castAt(20), 'black', 'horse')).toEqual([]);
	});

	it('places the kind a meet row meets', () => {
		const recipe = sagaRecipe(2);
		const made = recipe ? draws(recipe.layout, recipe.cast) : [];
		expect(made.length).toBeGreaterThan(0);
		for (const l of made)
			expect(l.pieces.some((p) => p.side === 'black' && p.kind === 'soldier')).toBe(true);
	});

	it('lets the endless recipes stand every kind anywhere it can', () => {
		const kinds: Kind[] = [
			'general',
			'advisor',
			'elephant',
			'horse',
			'chariot',
			'cannon',
			'soldier',
		];
		for (const job of jobs().filter((j) => j.name.startsWith('endless')))
			for (const side of ['red', 'black'] as const)
				for (const k of kinds) expect(homeIn(job.recipe.cast, side, k)).toEqual(homeOf(side, k));
	});
});

describe('the stored reply among replies that resist as long', () => {
	const soldierStill: Cast = { ...CHAPTER_1, blackMoves: new Set<Kind>(['general']) };
	const soldierMoves: Cast = { ...CHAPTER_1, blackMoves: new Set<Kind>(['general', 'soldier']) };

	// The bot keeps an untaught kind still, so the stored line must not move it either.
	it('is the General before a black kind that may not move', () => {
		const boxed = parseFen('3a5/4k4/9/2p6/9/9/9/9/9/R4K3 w - - 0 1');
		const solver = new Solver({ type: 'capture', square: sq('d9') }, legalMoves);
		expect(solver.line(boxed, 2)).toEqual(['a0a9', 'c6c5', 'a9d9']);
		expect(solver.line(boxed, 2, undefined, replyRank(soldierStill, false))).toEqual([
			'a0a9',
			'e8d8',
			'a9d9',
		]);
	});

	// On a flee row the ring follows the marked piece: the stored line shows it running.
	it("is the marked piece's own move on a flee row", () => {
		const rank = parseFen('3k5/9/9/9/9/1R7/9/9/4K4/6p2 w - - 0 1');
		const solver = new Solver({ type: 'capture', square: sq('g0') }, legalMoves);
		expect(solver.line(rank, 2, undefined, replyRank(soldierMoves, false))).toEqual([
			'b4b0',
			'd9d8',
			'b0g0',
		]);
		expect(solver.line(rank, 2, undefined, replyRank(soldierMoves, true))).toEqual([
			'b4b0',
			'g0f0',
			'b0f0',
		]);
	});

	// A General step a few moves into a game reads as a blunder; the Opening shows a reply a real game makes.
	it('is a Horse out, not a General step, on an Opening row', () => {
		const recipe = sagaRecipe(114) as Recipe;
		const board = parseFen('rnbakabnr/9/1c5c1/p1p3p1p/4p4/6P2/P1P1P3P/1C5C1/9/RNBAKABNR w - - 0 1');
		const solver = new Solver({ type: 'capture', square: sq('e5') }, recipe.replies);
		expect(solver.line(board, 2, undefined, recipe.rankReply)).toEqual(['b2e2', 'h9g7', 'e2e5']);
	});
});
