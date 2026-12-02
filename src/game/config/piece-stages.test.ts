import { describe, expect, it } from 'vitest';
import type { Kind, Side } from '../logic/xiangqi';
import { FACE_RADIUS, INK_BOXES, INK_HULLS, LAYER_SIZE } from './piece-art';
import {
	type LayerPlace,
	PIECE_GAP,
	PIECE_STAGES,
	piecePlacement,
	pieceStage,
} from './piece-stages';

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
/** Ink this close to the face's edge reads as touching the rim. */
const RIM_CLEARANCE = 2;

/** Where a layer's ink box lands on the piece texture. */
function inkOnFace({ key, x, y, scale }: LayerPlace) {
	const box = INK_BOXES[key.replace('pieces/', '')];
	if (!box) throw new Error(`no measured box for ${key}`);
	const [left, top, right, bottom] = box;
	return {
		left: x + scale * (left - CENTRE),
		top: y + scale * (top - CENTRE),
		right: x + scale * (right - CENTRE),
		bottom: y + scale * (bottom - CENTRE),
	};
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

describe('PIECE_STAGES', () => {
	it('never grows the icon or shrinks the character, so players move one way toward the real board', () => {
		for (let i = 1; i < PIECE_STAGES.length; i++) {
			const prev = PIECE_STAGES[i - 1];
			const next = PIECE_STAGES[i];
			expect(next?.iconScale).toBeLessThanOrEqual(prev?.iconScale ?? 0);
			expect(next?.iconAlpha).toBeLessThanOrEqual(prev?.iconAlpha ?? 0);
			expect(next?.charScale).toBeGreaterThanOrEqual(prev?.charScale ?? Infinity);
		}
	});

	it('ends on a character that dominates a small, faint illustration', () => {
		const last = PIECE_STAGES.at(-1);
		expect(last?.charScale).toBeGreaterThan(2.5 * (last?.iconScale ?? Infinity));
		expect(last?.iconAlpha).toBeLessThan(0.5);
	});

	it('changes the look one level after each boss milestone', () => {
		expect(PIECE_STAGES.map((s) => s.fromLevel)).toEqual([1, 11, 21, 31, 41]);
		expect(pieceStage(10).fromLevel).toBe(1);
		expect(pieceStage(11).fromLevel).toBe(11);
		expect(pieceStage(40).fromLevel).toBe(31);
	});

	it('keeps the endless tail on the traditional pieces', () => {
		expect(pieceStage(61)).toBe(PIECE_STAGES.at(-1));
		expect(pieceStage(500)).toBe(PIECE_STAGES.at(-1));
	});
});

describe('piecePlacement', () => {
	const cases = PIECE_STAGES.flatMap((stage) =>
		SIDES.flatMap((side) =>
			KINDS.map((kind) => ({ stage, side, kind, at: piecePlacement(stage, side, kind) })),
		),
	);

	it('keeps a visible gap between the illustration above and the character below, so the ink never touches', () => {
		for (const { stage, side, kind, at } of cases) {
			const icon = inkOnFace(at.icon);
			const char = inkOnFace(at.char);
			expect(char.top - icon.bottom, `L${stage.fromLevel} ${side} ${kind}`).toBeGreaterThanOrEqual(
				PIECE_GAP - 1e-9,
			);
		}
	});

	it('keeps both inks on the paper face, clear of the rim', () => {
		for (const { stage, side, kind, at } of cases) {
			for (const layer of [at.icon, at.char]) {
				expect(
					farthestInk(layer),
					`L${stage.fromLevel} ${side} ${kind} ${layer.key}`,
				).toBeLessThanOrEqual(FACE_RADIUS - RIM_CLEARANCE);
			}
		}
	});

	it('lines the characters of a stage up on one row', () => {
		for (const stage of PIECE_STAGES) {
			const mids = cases
				.filter((c) => c.stage === stage)
				.map((c) => inkOnFace(c.at.char))
				.map((b) => (b.top + b.bottom) / 2);
			expect(Math.max(...mids) - Math.min(...mids)).toBeLessThan(1e-9);
		}
	});
});
