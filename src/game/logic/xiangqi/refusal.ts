import { generalAttackedAt, generalSquare } from './check';
import { reaches } from './rules';
import { forward, ownHalf, pushTargets } from './targets';
import { fileOf, type Move, type Piece, type Position, rankOf, SQUARES } from './types';

/**
 * Why the side to move may not play a move, as a beginner needs to hear it. `shape`: not the piece's
 * move at all. `blocked`: a Chariot's line has a piece on it. `cannonScreen`: a Cannon captures over
 * exactly one piece. `cannonJump`: a Cannon jumps only to capture. `facing`: the two Generals would
 * face each other on an open file, and nothing else is wrong. `selfCheck`: the mover's General would
 * stand attacked.
 */
export type Refusal =
	| 'ownPiece'
	| 'shape'
	| 'blocked'
	| 'horseLeg'
	| 'elephantEye'
	| 'river'
	| 'palace'
	| 'soldierSideways'
	| 'soldierBack'
	| 'cannonScreen'
	| 'cannonJump'
	| 'facing'
	| 'selfCheck';

export type SafetyRefusal = Extract<Refusal, 'facing' | 'selfCheck'>;

/** The safety refusal of a move the piece's rule allows: made on `cells` and taken back. */
function safetyOf(cells: (Piece | null)[], move: Move, general: number): SafetyRefusal | null {
	const p = cells[move.from] as Piece;
	const captured = cells[move.to] ?? null;
	cells[move.to] = p;
	cells[move.from] = null;
	const g = p.kind === 'general' ? move.to : general;
	const attacked = generalAttackedAt(cells, p.side, g);
	const facingOnly = attacked && !generalAttackedAt(cells, p.side, g, false);
	cells[move.from] = p;
	cells[move.to] = captured;
	if (!attacked) return null;
	return facingOnly ? 'facing' : 'selfCheck';
}

function shapeOf(pos: Position, piece: Piece, move: Move): Refusal {
	const df = fileOf(move.to) - fileOf(move.from);
	const dr = rankOf(move.to) - rankOf(move.from);
	const [af, ar] = [Math.abs(df), Math.abs(dr)];
	const straight = df === 0 || dr === 0;
	switch (piece.kind) {
		case 'general':
			return af + ar === 1 ? 'palace' : 'shape';
		case 'advisor':
			return af === 1 && ar === 1 ? 'palace' : 'shape';
		case 'elephant':
			if (af !== 2 || ar !== 2) return 'shape';
			return ownHalf(piece.side, rankOf(move.to)) ? 'elephantEye' : 'river';
		case 'horse':
			return af + ar === 3 && af > 0 && ar > 0 ? 'horseLeg' : 'shape';
		case 'chariot':
			return straight ? 'blocked' : 'shape';
		case 'cannon':
			if (!straight) return 'shape';
			return pos.board[move.to] ? 'cannonScreen' : 'cannonJump';
		case 'soldier':
			if (af + ar !== 1) return 'shape';
			if (dr === -forward(piece.side)) return 'soldierBack';
			return dr === 0 ? 'soldierSideways' : 'shape';
	}
}

/**
 * The first reason the side to move may not play `move`, or null when it is legal. The piece on
 * `move.from` must belong to the side to move.
 */
export function refusalOf(pos: Position, move: Move): Refusal | null {
	const piece = pos.board[move.from];
	if (piece?.side !== pos.turn) throw new Error('refusalOf needs a piece of the side to move');
	if (pos.board[move.to]?.side === pos.turn) return 'ownPiece';
	if (!reaches(pos, move.from, move.to)) return shapeOf(pos, piece, move);
	const cells = pos.board.slice();
	return safetyOf(cells, move, generalSquare(cells, pos.turn));
}

/**
 * Every move the side to move's pieces (or only the one on `from`) may make by their rules that the
 * General's safety forbids.
 */
export function safetyRefusals(pos: Position, from?: number): { move: Move; why: SafetyRefusal }[] {
	const cells = pos.board.slice();
	const general = generalSquare(cells, pos.turn);
	const out: { move: Move; why: SafetyRefusal }[] = [];
	const buf: number[] = [];
	const [lo, hi] = from === undefined ? [0, SQUARES] : [from, from + 1];
	for (let sq = lo; sq < hi; sq++) {
		if (cells[sq]?.side !== pos.turn) continue;
		buf.length = 0;
		pushTargets(cells, sq, buf, false);
		for (const to of buf) {
			const why = safetyOf(cells, { from: sq, to }, general);
			if (why) out.push({ move: { from: sq, to }, why });
		}
	}
	return out;
}
