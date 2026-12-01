import { FILES, type Piece, RANKS, type Side, type Square } from './types';

export type Cells = ReadonlyArray<Piece | null>;
type Step = readonly [number, number];

export const ORTHO: readonly Step[] = [
	[1, 0],
	[-1, 0],
	[0, 1],
	[0, -1],
];
const DIAG: readonly Step[] = [
	[1, 1],
	[1, -1],
	[-1, 1],
	[-1, -1],
];
/** Horse jumps as [file step, rank step]. */
export const HORSE: readonly Step[] = [
	[1, 2],
	[-1, 2],
	[1, -2],
	[-1, -2],
	[2, 1],
	[2, -1],
	[-2, 1],
	[-2, -1],
];

export const onBoard = (f: number, r: number): boolean =>
	f >= 0 && f < FILES && r >= 0 && r < RANKS;
export const inPalace = (side: Side, f: number, r: number): boolean =>
	f >= 3 && f <= 5 && (side === 'red' ? r >= 7 && r < RANKS : r >= 0 && r <= 2);
const ownHalf = (side: Side, r: number): boolean => (side === 'red' ? r >= 5 : r <= 4);
/** The rank step a soldier of `side` takes forward. */
export const forward = (side: Side): number => (side === 'red' ? -1 : 1);
/** The square a horse on `from` must find empty to jump by (df, dr): one straight step along the long side. */
export const horseLeg = (from: Square, df: number, dr: number): Square =>
	Math.abs(dr) === 2 ? from + (dr / 2) * FILES : from + df / 2;

function add(cells: Cells, side: Side, sq: Square, out: Square[], attacks: boolean): void {
	const q = cells[sq];
	if (attacks || !q || q.side !== side) out.push(sq);
}

/**
 * Pushes the target squares of the piece on `from`, ignoring check. With `attacks`, pushes the
 * squares it attacks instead: own pieces count as attacked, and a cannon gives only the squares
 * past its screen.
 */
export function pushTargets(cells: Cells, from: Square, out: Square[], attacks: boolean): void {
	const p = cells[from];
	if (!p) return;
	const { side } = p;
	const f = from % FILES;
	const r = (from - f) / FILES;
	switch (p.kind) {
		case 'general':
		case 'advisor': {
			const steps = p.kind === 'general' ? ORTHO : DIAG;
			for (let i = 0; i < 4; i++) {
				const s = steps[i];
				if (inPalace(side, f + s[0], r + s[1]))
					add(cells, side, from + s[1] * FILES + s[0], out, attacks);
			}
			return;
		}
		case 'elephant':
			for (let i = 0; i < 4; i++) {
				const s = DIAG[i];
				const nf = f + 2 * s[0];
				const nr = r + 2 * s[1];
				if (onBoard(nf, nr) && ownHalf(side, nr) && !cells[from + s[1] * FILES + s[0]]) {
					add(cells, side, nr * FILES + nf, out, attacks);
				}
			}
			return;
		case 'horse':
			for (let i = 0; i < 8; i++) {
				const s = HORSE[i];
				if (onBoard(f + s[0], r + s[1]) && !cells[horseLeg(from, s[0], s[1])]) {
					add(cells, side, from + s[1] * FILES + s[0], out, attacks);
				}
			}
			return;
		case 'chariot':
			for (let i = 0; i < 4; i++) slideChariot(cells, side, f, r, ORTHO[i], out, attacks);
			return;
		case 'cannon':
			for (let i = 0; i < 4; i++) slideCannon(cells, side, f, r, ORTHO[i], out, attacks);
			return;
		case 'soldier': {
			const ahead = r + forward(side);
			if (ahead >= 0 && ahead < RANKS) add(cells, side, ahead * FILES + f, out, attacks);
			if (!ownHalf(side, r)) {
				if (f > 0) add(cells, side, from - 1, out, attacks);
				if (f < FILES - 1) add(cells, side, from + 1, out, attacks);
			}
			return;
		}
	}
}

function slideChariot(
	cells: Cells,
	side: Side,
	f: number,
	r: number,
	step: Step,
	out: Square[],
	attacks: boolean,
): void {
	const df = step[0];
	const dr = step[1];
	for (let nf = f + df, nr = r + dr; onBoard(nf, nr); nf += df, nr += dr) {
		const sq = nr * FILES + nf;
		add(cells, side, sq, out, attacks);
		if (cells[sq]) return;
	}
}

/** Moves: the empty squares before the screen, then the first enemy past it. Attacks: every square past the screen up to the next piece. */
function slideCannon(
	cells: Cells,
	side: Side,
	f: number,
	r: number,
	step: Step,
	out: Square[],
	attacks: boolean,
): void {
	const df = step[0];
	const dr = step[1];
	let screened = false;
	for (let nf = f + df, nr = r + dr; onBoard(nf, nr); nf += df, nr += dr) {
		const sq = nr * FILES + nf;
		const occupied = !!cells[sq];
		if (!screened) {
			if (occupied) screened = true;
			else if (!attacks) out.push(sq);
			continue;
		}
		if (attacks || occupied) add(cells, side, sq, out, attacks);
		if (occupied) return;
	}
}
