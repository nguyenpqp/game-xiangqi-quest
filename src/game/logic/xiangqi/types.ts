export type Side = 'red' | 'black';
export type Kind = 'general' | 'advisor' | 'elephant' | 'horse' | 'chariot' | 'cannon' | 'soldier';

export interface Piece {
	side: Side;
	kind: Kind;
}

/** 0..89, `rank * 9 + file`. File 0..8 left to right from red's view; rank 0 is black's back rank. */
export type Square = number;

export interface Move {
	from: Square;
	to: Square;
}

/** ICCS move text such as `"h2e2"`: file letter a..i, rank digit 0..9 counted from red's side. */
export type MoveKey = string;

export interface Position {
	board: ReadonlyArray<Piece | null>;
	turn: Side;
}

export const FILES = 9;
export const RANKS = 10;
export const SQUARES = FILES * RANKS;

export const square = (file: number, rank: number): Square => rank * FILES + file;
export const fileOf = (sq: Square): number => sq % FILES;
export const rankOf = (sq: Square): number => (sq - (sq % FILES)) / FILES;
export const opponent = (side: Side): Side => (side === 'red' ? 'black' : 'red');
