import { type Cells, forward, HORSE, horseLeg, inPalace, ORTHO, onBoard } from './targets';
import { FILES, type Kind, opponent, type Side, SQUARES, type Square } from './types';

const palaceSquares = (side: Side): Square[] => {
	const out: Square[] = [];
	for (let sq = 0; sq < SQUARES; sq++)
		if (inPalace(side, sq % FILES, Math.floor(sq / FILES))) out.push(sq);
	return out;
};
const PALACE: Record<Side, readonly Square[]> = {
	red: palaceSquares('red'),
	black: palaceSquares('black'),
};

/** The square of `side`'s general; throws when it is missing, which no legal position allows. */
export function generalSquare(cells: Cells, side: Side): Square {
	for (const sq of PALACE[side]) {
		const p = cells[sq];
		if (p && p.side === side && p.kind === 'general') return sq;
	}
	throw new Error(`No ${side} general on the board`);
}

const enemyAt = (cells: Cells, sq: Square, enemy: Side, kind: Kind): boolean => {
	const p = cells[sq];
	return !!p && p.side === enemy && p.kind === kind;
};

/**
 * True when `side`'s general on `g` is attacked, or faces the other general on an open file. With
 * `facing` false, the two generals may face each other.
 */
export function generalAttackedAt(cells: Cells, side: Side, g: Square, facing = true): boolean {
	const enemy = opponent(side);
	const gf = g % FILES;
	const gr = (g - gf) / FILES;

	for (let i = 0; i < 4; i++) {
		const s = ORTHO[i];
		const df = s[0];
		const dr = s[1];
		let screened = false;
		for (let f = gf + df, r = gr + dr; onBoard(f, r); f += df, r += dr) {
			const p = cells[r * FILES + f];
			if (!p) continue;
			if (screened) {
				if (p.side === enemy && p.kind === 'cannon') return true;
				break;
			}
			if (
				p.side === enemy &&
				(p.kind === 'chariot' || (facing && p.kind === 'general' && df === 0))
			) {
				return true;
			}
			screened = true;
		}
	}

	for (let i = 0; i < 8; i++) {
		const s = HORSE[i];
		const df = s[0];
		const dr = s[1];
		if (!onBoard(gf + df, gr + dr)) continue;
		const horse = g + dr * FILES + df;
		if (enemyAt(cells, horse, enemy, 'horse') && !cells[horseLeg(horse, -df, -dr)]) return true;
	}

	const front = gr - forward(enemy);
	if (enemyAt(cells, front * FILES + gf, enemy, 'soldier')) return true;
	return (
		(gf > 0 && enemyAt(cells, g - 1, enemy, 'soldier')) ||
		(gf < FILES - 1 && enemyAt(cells, g + 1, enemy, 'soldier'))
	);
}

export const generalAttacked = (cells: Cells, side: Side): boolean =>
	generalAttackedAt(cells, side, generalSquare(cells, side));
