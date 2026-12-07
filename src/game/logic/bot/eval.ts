import {
	attackedBy,
	fileOf,
	generalSquare,
	inPalace,
	type Kind,
	type Move,
	ORTHO,
	opponent,
	type Piece,
	type Position,
	rankOf,
	type Side,
	SQUARES,
	type Square,
	square,
} from '../xiangqi';

const VALUE: Record<Kind, number> = {
	general: 0,
	advisor: 200,
	elephant: 200,
	horse: 400,
	chariot: 900,
	cannon: 450,
	soldier: 100,
};
const CROSSED_SOLDIER = 100;
/** Score per square controlled; small next to material, so it only breaks near ties. */
const MOBILITY = 5;

const crossed = (p: Piece, sq: Square): boolean =>
	p.side === 'red' ? rankOf(sq) <= 4 : rankOf(sq) >= 5;

export const pieceValue = (p: Piece, sq: Square): number =>
	VALUE[p.kind] + (p.kind === 'soldier' && crossed(p, sq) ? CROSSED_SOLDIER : 0);

/** Material from the side to move's view. */
export function material(pos: Position): number {
	let score = 0;
	for (let sq = 0; sq < SQUARES; sq++) {
		const p = pos.board[sq];
		if (p) score += p.side === pos.turn ? pieceValue(p, sq) : -pieceValue(p, sq);
	}
	return score;
}

/** Material and mobility, from the side to move's view. */
export function evaluate(pos: Position): number {
	const control = attackedBy(pos, pos.turn).size - attackedBy(pos, opponent(pos.turn)).size;
	return material(pos) + MOBILITY * control;
}

/** Per point a General may step to: a boxed-in General is close to mate. */
const ROOM = 30;
/** Per point an attacker stands closer to the enemy General, so a side with no mate in sight still closes in. */
const NEAR = 4;
const ATTACKER: Record<Kind, boolean> = {
	general: false,
	advisor: false,
	elephant: false,
	horse: true,
	chariot: true,
	cannon: true,
	soldier: true,
};

/** The points next to `side`'s General on `g`, in its palace, that hold no piece of its own and that `enemy` does not attack. */
function room(pos: Position, side: Side, g: Square, enemy: ReadonlySet<Square>): number {
	let free = 0;
	for (const [df, dr] of ORTHO) {
		const f = fileOf(g) + df;
		const r = rankOf(g) + dr;
		const sq = square(f, r);
		if (inPalace(side, f, r) && pos.board[sq]?.side !== side && !enemy.has(sq)) free++;
	}
	return free;
}

/**
 * `evaluate` for an endgame, where material alone gives the stronger side no plan: it also counts the room each
 * General has, `roomWeight` per point, and how close each side's attackers stand to the enemy General.
 */
export function evaluateEndgame(pos: Position, roomWeight = ROOM): number {
	const me = pos.turn;
	const them = opponent(me);
	const mine = attackedBy(pos, me);
	const theirs = attackedBy(pos, them);
	const myGeneral = generalSquare(pos.board, me);
	const theirGeneral = generalSquare(pos.board, them);
	let score = 0;
	for (let sq = 0; sq < SQUARES; sq++) {
		const p = pos.board[sq];
		if (!p) continue;
		const sign = p.side === me ? 1 : -1;
		score += sign * pieceValue(p, sq);
		if (!ATTACKER[p.kind]) continue;
		const target = p.side === me ? theirGeneral : myGeneral;
		const distance = Math.abs(fileOf(sq) - fileOf(target)) + Math.abs(rankOf(sq) - rankOf(target));
		score -= sign * NEAR * distance;
	}
	return (
		score +
		MOBILITY * (mine.size - theirs.size) +
		(roomWeight &&
			roomWeight * (room(pos, me, myGeneral, theirs) - room(pos, them, theirGeneral, mine)))
	);
}

/** The kinds a side starts with two of that weigh the room in a full game. */
const ARMY: ReadonlySet<Kind> = new Set(['chariot', 'horse', 'cannon']);
/** Two of each `ARMY` kind a side, both sides: the value at the start. */
const FULL_ARMY = 2 * 2 * [...ARMY].reduce((sum, kind) => sum + VALUE[kind], 0);

/**
 * `evaluateEndgame` whose room weighs in only as the Chariots, Horses and Cannons come off: on a full board a General
 * walled in by its own Advisors is safe, not near mate.
 */
export function evaluateFullGame(pos: Position): number {
	let army = 0;
	for (const p of pos.board) if (p && ARMY.has(p.kind)) army += VALUE[p.kind];
	return evaluateEndgame(pos, ROOM * (1 - army / FULL_ARMY));
}

/** Captures first, the most valuable victim first; other moves keep their order. */
export function orderMoves(pos: Position, moves: Move[]): Move[] {
	const gain = (m: Move): number => {
		const victim = pos.board[m.to];
		return victim ? pieceValue(victim, m.to) : 0;
	};
	return moves.sort((a, b) => gain(b) - gain(a));
}
