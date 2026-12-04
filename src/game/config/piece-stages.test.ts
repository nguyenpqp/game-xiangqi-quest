import { describe, expect, it } from 'vitest';
import { type Kind, parseFen, type Side } from '../logic/xiangqi';
import { BOOSTERS, boosterLessonAt } from './booster-lessons';
import { CHAPTERS } from './chapters';
import { CURRICULUM, rowOf } from './curriculum';
import { isFullBoardChapter } from './ideas';
import { blackKindsAt, redKindsAt } from './kinds-at';
import { sagaLevels } from './levels';
import { INK_BOXES, INK_HULLS, LAYER_SIZE, RING_RADIUS } from './piece-art';
import {
	chapterStage,
	type LayerPlace,
	PICTURE_STAGE,
	PIECE_GAP,
	PIECE_STAGES,
	piecePlacement,
	pieceStage,
} from './piece-stages';
import { WELCOME_LEVEL } from './welcome-level';

const SIDES: readonly Side[] = ['red', 'black'];
const KINDS: readonly Kind[] = [
	'general',
	'advisor',
	'elephant',
	'horse',
	'chariot',
	'cannon',
	'soldier',
];
const CENTRE = LAYER_SIZE / 2;
const shareOf = (levelId: number) => pieceStage(levelId).iconShare;
const chapterShares = (length: number) =>
	Array.from({ length }, (_, age) => chapterStage(age, length).iconShare);

/** Where a layer's ink box lands on the piece texture, top to bottom. */
function inkOnFace({ key, y, scale }: LayerPlace) {
	const box = INK_BOXES[key.replace('pieces/', '')];
	if (!box) throw new Error(`no measured box for ${key}`);
	const [, top, , bottom] = box;
	return { top: y + scale * (top - CENTRE), bottom: y + scale * (bottom - CENTRE) };
}

/** The farthest point of a layer's ink outline from the face's centre. */
function farthestInk({ key, x, y, scale }: LayerPlace): number {
	const hull = INK_HULLS[key.replace('pieces/', '')];
	if (!hull) throw new Error(`no measured outline for ${key}`);
	return Math.max(
		...hull.map(([u, v]) =>
			Math.hypot(x + scale * (u - CENTRE) - CENTRE, y + scale * (v - CENTRE) - CENTRE),
		),
	);
}

describe('pieceStage', () => {
	it('has four looks, from a 70/30 picture to the character alone', () => {
		expect(PIECE_STAGES.map((s) => s.iconShare)).toEqual([0.7, 0.5, 0.3, 0]);
	});

	it('gives Show icons the largest picture', () => {
		expect(PICTURE_STAGE).toBe(PIECE_STAGES[0]);
		expect(PICTURE_STAGE.iconShare).toBe(Math.max(...PIECE_STAGES.map((s) => s.iconShare)));
	});

	// A chapter of ideas brings no new piece: it keeps the character alone the saga reached at L110.
	it('opens every chapter but the chapters of ideas on the largest picture', () => {
		for (const { first } of CHAPTERS.filter((c) => !isFullBoardChapter(c.topic)))
			expect(pieceStage(first), `L${first}`).toBe(PICTURE_STAGE);
	});

	it("opens every new piece's teach level on the largest picture", () => {
		for (const level of sagaLevels.filter((l) => l.teach)) {
			expect(pieceStage(level.id), `L${level.id}`).toBe(PICTURE_STAGE);
		}
	});

	// The user: "đảm bảo mỗi lần giới thiệu quân mới thì phải ít nhất 50/50 hình/chữ".
	it('shows a kind the player meets for the first time with at least half picture', () => {
		const seen = new Set<Kind>();
		for (const { id } of CURRICULUM) {
			for (const kind of [...redKindsAt(id), ...blackKindsAt(id)]) {
				if (seen.has(kind)) continue;
				seen.add(kind);
				expect(shareOf(id), `the ${kind} on L${id}`).toBeGreaterThanOrEqual(0.5);
			}
		}
		expect(seen.size).toBe(KINDS.length);
	});

	// R17: the black character is learnt beside the red one, so each side's first board of a kind shows its picture too.
	it('shows each side of each kind on its first board in the bank with at least half picture', () => {
		const firsts = new Map<string, number>();
		for (const level of [WELCOME_LEVEL, ...sagaLevels])
			for (const p of parseFen(level.fen).board)
				if (p && !firsts.has(`${p.side} ${p.kind}`)) firsts.set(`${p.side} ${p.kind}`, level.id);
		expect(firsts.size).toBe(SIDES.length * KINDS.length);
		for (const [piece, id] of firsts)
			expect(shareOf(id), `the ${piece} on L${id}`).toBeGreaterThanOrEqual(0.5);
	});

	it('splits a chapter into four equal steps of a quarter of its length, the last look taking the rest', () => {
		expect(chapterShares(10)).toEqual([0.7, 0.7, 0.5, 0.5, 0.3, 0.3, 0, 0, 0, 0]);
		expect(chapterShares(8)).toEqual([0.7, 0.7, 0.5, 0.5, 0.3, 0.3, 0, 0]);
		expect(chapterShares(12)).toEqual([0.7, 0.7, 0.7, 0.5, 0.5, 0.5, 0.3, 0.3, 0.3, 0, 0, 0]);
	});

	it('only shrinks the picture inside a chapter, and ends a chapter of 4 or more levels on the character alone', () => {
		for (const { first, last } of CHAPTERS) {
			for (let id = first + 1; id <= last; id++) {
				expect(shareOf(id), `L${id}`).toBeLessThanOrEqual(shareOf(id - 1));
			}
			expect(shareOf(last), `L${last}`).toBe(0);
		}
	});

	// The user: the character alone is a new thing, so it never shares a level with another.
	it('shows the character alone first on a row of its chapter that brings nothing else new', () => {
		const steps = CHAPTERS.filter((c) => !isFullBoardChapter(c.topic)).map(({ first, last }) => {
			const id = CURRICULUM.slice(first - 1, last).find((r) => shareOf(r.id) === 0)?.id ?? 0;
			const row = rowOf(id);
			const firstBot = !CURRICULUM.some((r) => r.id < id && r.bot === row?.bot);
			return [id, row?.role, row?.role === 'familiar' && row.meets, row?.bot && firstBot];
		});
		expect(steps.map(([id]) => id)).toEqual([10, 23, 34, 46, 60, 69, 79, 89, 99, 110]);
		const crowded = steps.filter(
			([id, role, meets, bot]) =>
				role === 'learn' || meets || bot || BOOSTERS.map(boosterLessonAt).includes(id as number),
		);
		expect(crowded).toEqual([]);
	});

	it('keeps a smaller picture where the chapter spacing puts it', () => {
		const soldier = CHAPTERS[1] as (typeof CHAPTERS)[number];
		const shares = CURRICULUM.slice(soldier.first - 1, soldier.last).map((r) => shareOf(r.id));
		expect(shares).toEqual([0.7, 0.7, 0.7, 0.5, 0.5, 0.5, 0.3, 0.3, 0.3, 0.3, 0, 0]);
	});

	it('ends the piece chapters, the chapters of ideas and the endless tail on the character alone', () => {
		expect([112, 113, 122, 123, 132, 133, 500].map(shareOf)).toEqual([0, 0, 0, 0, 0, 0, 0]);
	});
});

describe('piecePlacement', () => {
	const cases = PIECE_STAGES.flatMap((stage) =>
		SIDES.flatMap((side) =>
			KINDS.map((kind) => ({
				name: `${stage.iconShare} ${side} ${kind}`,
				stage,
				at: piecePlacement(stage, side, kind),
			})),
		),
	);

	it('draws no illustration on the character-only look', () => {
		for (const { name, stage, at } of cases) {
			expect(at.icon === null, `${name}`).toBe(stage.iconShare === 0);
		}
	});

	it("splits each piece's ink height between illustration and character within 5 points of its look", () => {
		for (const { name, stage, at } of cases) {
			if (!at.icon) continue;
			const icon = inkOnFace(at.icon);
			const char = inkOnFace(at.char);
			const iconH = icon.bottom - icon.top;
			const split = iconH / (iconH + char.bottom - char.top);
			expect(Math.abs(split - stage.iconShare), `${name}`).toBeLessThanOrEqual(0.05);
		}
	});

	it('keeps a gap between the illustration above and the character below, so the ink never touches', () => {
		for (const { name, at } of cases) {
			if (!at.icon) continue;
			const gap = inkOnFace(at.char).top - inkOnFace(at.icon).bottom;
			expect(gap, `${name}`).toBeGreaterThanOrEqual(PIECE_GAP - 1e-9);
		}
	});

	it('fills the face up to the gold ring and never covers it', () => {
		for (const { name, at } of cases) {
			const reach = Math.max(...[at.icon, at.char].flatMap((l) => (l ? [farthestInk(l)] : [])));
			expect(reach, `${name}`).toBeLessThanOrEqual(RING_RADIUS + 1e-6);
			expect(reach, `${name}`).toBeGreaterThan(RING_RADIUS - 0.01);
		}
	});
});
