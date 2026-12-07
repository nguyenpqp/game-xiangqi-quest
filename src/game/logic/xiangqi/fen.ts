import {
	FILES,
	fileOf,
	type Kind,
	type Move,
	type MoveKey,
	type Piece,
	type Position,
	RANKS,
	rankOf,
	square,
} from './types';

export const START_FEN = 'rnbakabnr/9/1c5c1/p1p1p1p1p/9/9/P1P1P1P1P/1C5C1/9/RNBAKABNR w - - 0 1';

const KIND_OF: Record<string, Kind> = {
	k: 'general',
	a: 'advisor',
	b: 'elephant',
	e: 'elephant',
	n: 'horse',
	h: 'horse',
	r: 'chariot',
	c: 'cannon',
	p: 'soldier',
};
const LETTER_OF: Record<Kind, string> = {
	general: 'k',
	advisor: 'a',
	elephant: 'b',
	horse: 'n',
	chariot: 'r',
	cannon: 'c',
	soldier: 'p',
};

/** Reads standard Xiangqi FEN: rows from black's back rank down, `w` (red) or `b` to move. */
export function parseFen(fen: string): Position {
	const [placement = '', turn] = fen.trim().split(/\s+/);
	const rows = placement.split('/');
	if (rows.length !== RANKS) throw new Error(`FEN needs ${RANKS} rows: ${fen}`);
	if (turn !== 'w' && turn !== 'b') throw new Error(`FEN side to move must be w or b: ${fen}`);
	const board: (Piece | null)[] = [];
	for (const row of rows) {
		const start = board.length;
		for (const ch of row) {
			if (ch >= '1' && ch <= '9') {
				for (let i = 0; i < Number(ch); i++) board.push(null);
				continue;
			}
			const kind = KIND_OF[ch.toLowerCase()];
			if (!kind) throw new Error(`FEN has an unknown piece '${ch}': ${fen}`);
			board.push({ side: ch === ch.toLowerCase() ? 'black' : 'red', kind });
		}
		if (board.length - start !== FILES) throw new Error(`FEN row '${row}' is not ${FILES} wide`);
	}
	for (const side of ['red', 'black'] as const) {
		const generals = board.filter((p) => p?.side === side && p.kind === 'general').length;
		if (generals !== 1) throw new Error(`FEN needs one ${side} general: ${fen}`);
	}
	return { board, turn: turn === 'w' ? 'red' : 'black' };
}

export function toFen(pos: Position): string {
	const rows: string[] = [];
	for (let r = 0; r < RANKS; r++) {
		let row = '';
		let empty = 0;
		for (let f = 0; f < FILES; f++) {
			const p = pos.board[square(f, r)];
			if (!p) {
				empty++;
				continue;
			}
			if (empty) row += empty;
			empty = 0;
			const letter = LETTER_OF[p.kind];
			row += p.side === 'red' ? letter.toUpperCase() : letter;
		}
		rows.push(empty ? row + empty : row);
	}
	return `${rows.join('/')} ${pos.turn === 'red' ? 'w' : 'b'} - - 0 1`;
}

const FILE_LETTERS = 'abcdefghi';
const iccs = (sq: number): string => `${FILE_LETTERS[fileOf(sq)]}${RANKS - 1 - rankOf(sq)}`;

export function moveKey(m: Move): MoveKey {
	return iccs(m.from) + iccs(m.to);
}

export const isMoveKey = (key: string): key is MoveKey => /^[a-i][0-9][a-i][0-9]$/.test(key);

export function parseMoveKey(key: MoveKey): Move {
	if (!isMoveKey(key)) throw new Error(`Not an ICCS move: '${key}'`);
	const at = (i: number) =>
		square(FILE_LETTERS.indexOf(key[i] as string), RANKS - 1 - Number(key[i + 1]));
	return { from: at(0), to: at(2) };
}
