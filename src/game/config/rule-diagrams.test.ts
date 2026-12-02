import { describe, expect, test } from 'vitest';
import {
	applyMove,
	type Kind,
	legalMoves,
	outcome,
	type Piece,
	type Position,
	type Side,
	SQUARES,
	type Square,
	square,
} from '../logic/xiangqi';
import { type Diagram, inWindow, ruleDiagram } from './rule-diagrams';
import { RULES, type RuleId } from './rules';

/**
 * The diagrams teach the rules, so each one is played on the engine: what it marks reachable is legal, what it
 * crosses out is not, and a mate diagram ends in the result its rule names.
 */

/**
 * The diagram's pieces on a full board. The engine needs both Generals, so a General the diagram leaves out stands
 * on its back rank outside the window, with a piece of its own side in front so it never faces the other.
 */
function boardOf(d: Diagram): (Piece | null)[] {
	const board: (Piece | null)[] = Array.from({ length: SQUARES }, () => null);
	for (const { at, piece } of d.pieces) board[at] = piece;
	const hide = (side: Side, back: number, front: number): void => {
		if (d.pieces.some((p) => p.piece.side === side && p.piece.kind === 'general')) return;
		const file = [3, 4, 5].find(
			(f) => !inWindow(d, square(f, back)) && !inWindow(d, square(f, front)),
		);
		if (file === undefined) throw new Error(`no room to hide the ${side} General`);
		board[square(file, back)] = { side, kind: 'general' };
		board[square(file, front)] = { side, kind: 'advisor' };
	};
	hide('red', 9, 8);
	hide('black', 0, 1);
	return board;
}

const redPieces = (d: Diagram): Square[] =>
	d.pieces.filter((p) => p.piece.side === 'red').map((p) => p.at);

const targets = (pos: Position, from: readonly Square[]): Set<Square> =>
	new Set(from.flatMap((sq) => legalMoves(pos, sq).map((m) => m.to)));

const isLegal = (pos: Position, from: Square, to: Square): boolean =>
	legalMoves(pos, from).some((m) => m.to === to);

/** The position once the diagram's legal move is played, black to move; with no such move, the diagram's own. */
function afterMove(d: Diagram, red: Position): Position {
	const move = d.arrows.find((a) => !a.refused);
	return move ? applyMove(red, move).position : { ...red, turn: 'black' };
}

/** What a mate rule's diagram leaves black with once its move is played. */
const ENDS = {
	'mate.one': 'checkmate',
	'mate.noMoves': 'stalemate',
	'mate.horseCannon': 'checkmate',
	'mate.doubleChariot': 'checkmate',
	'mate.doubleCannon': 'checkmate',
} as const satisfies Partial<Record<RuleId, 'checkmate' | 'stalemate'>>;

const PIECE_TOPICS: readonly string[] = [
	'chariot',
	'cannon',
	'horse',
	'soldier',
	'elephant',
	'advisor',
	'general',
] satisfies Kind[];

test.each(RULES.filter((r) => PIECE_TOPICS.includes(r.topic)).map((r) => [r.id, r.topic]))(
	'the %s diagram shows a red %s',
	(id, kind) => {
		const pieces = ruleDiagram(id).pieces;
		expect(pieces.some((p) => p.piece.side === 'red' && p.piece.kind === kind)).toBe(true);
	},
);

describe.each(RULES.map((r) => r.id))('the %s diagram', (id) => {
	const d = ruleDiagram(id);
	const red: Position = { board: boardOf(d), turn: 'red' };

	test('marks as reachable only points a red piece can move to, and crosses out the rest', () => {
		const reach = targets(red, redPieces(d));
		const wrong = d.marks.filter(
			({ at, mark }) =>
				(mark === 'reach' && !reach.has(at)) || (mark === 'refused' && reach.has(at)),
		);
		expect(wrong).toEqual([]);
	});

	test('draws legal red moves as plain arrows, and refused ones ending on a cross', () => {
		const wrong = d.arrows.filter(
			(a) =>
				red.board[a.from]?.side !== 'red' ||
				isLegal(red, a.from, a.to) === a.refused ||
				(a.refused && !d.marks.some((m) => m.at === a.to && m.mark === 'refused')),
		);
		expect(wrong).toEqual([]);
	});

	test('after its move, the black General cannot reach a point marked as no escape', () => {
		const after = afterMove(d, red);
		const general = after.board.findIndex((p) => p?.side === 'black' && p.kind === 'general');
		const escapes = targets(after, [general]);
		expect(d.marks.filter((m) => m.mark === 'noEscape' && escapes.has(m.at))).toEqual([]);
	});
});

test.each(Object.entries(ENDS))('the %s diagram ends in %s once its move is played', (id, end) => {
	const d = ruleDiagram(id as RuleId);
	expect(outcome(afterMove(d, { board: boardOf(d), turn: 'red' }))).toBe(end);
});
