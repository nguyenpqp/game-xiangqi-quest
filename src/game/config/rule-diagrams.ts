import {
	FILES,
	fileOf,
	type Kind,
	type Piece,
	RANKS,
	rankOf,
	type Square,
	square,
} from '../logic/xiangqi';
import type { RuleId } from './rules';

/** A point of a diagram's window: column and row from its top-left corner. */
type Cell = readonly [col: number, row: number];

interface DiagramSource {
	/** The board point at the window's top-left corner: file 0..8 from red's left, rank 0 is black's back rank. */
	readonly at: Cell;
	/**
	 * One string per rank, top down, one character per file: a FEN letter (red in upper case); `*` a point red can
	 * move to; `x` a point red may not move to; `#` a point the black General may not move to after the arrows;
	 * `.` an empty point.
	 */
	readonly rows: readonly string[];
	/** Moves drawn as arrows; a refused one ends on an `x`. */
	readonly arrows?: readonly { readonly from: Cell; readonly to: Cell; readonly refused?: true }[];
}

export type Mark = 'reach' | 'refused' | 'noEscape';

export interface Diagram {
	/** The window on the board: its first file and rank, and how many of each it shows. */
	readonly file: number;
	readonly rank: number;
	readonly files: number;
	readonly ranks: number;
	readonly pieces: readonly { readonly at: Square; readonly piece: Piece }[];
	readonly marks: readonly { readonly at: Square; readonly mark: Mark }[];
	readonly arrows: readonly {
		readonly from: Square;
		readonly to: Square;
		readonly refused: boolean;
	}[];
}

const KIND_OF: Readonly<Record<string, Kind>> = {
	k: 'general',
	a: 'advisor',
	b: 'elephant',
	n: 'horse',
	r: 'chariot',
	c: 'cannon',
	p: 'soldier',
};
const MARK_OF: Readonly<Record<string, Mark>> = { '*': 'reach', x: 'refused', '#': 'noEscape' };

const SOURCES: Readonly<Record<RuleId, DiagramSource>> = {
	'chariot.move': { at: [2, 3], rows: ['..*..', '..*..', '**R**', '..*..', '..*..'] },
	'chariot.capture': {
		at: [2, 5],
		rows: ['.....', 'R**n.', '.....'],
		arrows: [{ from: [0, 1], to: [3, 1] }],
	},
	'chariot.block': { at: [2, 5], rows: ['.....', 'R*Pxx', '.....'] },
	'cannon.move': { at: [2, 3], rows: ['..*..', '..*..', '**C**', '..*..', '..*..'] },
	'cannon.screen': {
		at: [2, 5],
		rows: ['.....', 'C*pxr', '.....'],
		arrows: [{ from: [0, 1], to: [4, 1] }],
	},
	'horse.move': { at: [2, 3], rows: ['.*.*.', '*...*', '..N..', '*...*', '.*.*.'] },
	'horse.leg': { at: [2, 4], rows: ['.x.x.', '*.P.*', '..N..', '*...*'] },
	'soldier.forward': { at: [3, 5], rows: ['.*.', 'xPx', '...'] },
	'soldier.sideways': { at: [3, 3], rows: ['.*.', '*P*', '...'] },
	'soldier.noBack': { at: [3, 3], rows: ['.*.', '*P*', '.x.'] },
	'elephant.move': { at: [2, 5], rows: ['*...*', '.....', '..B..', '.....', '*.K.*'] },
	'elephant.eye': { at: [2, 5], rows: ['x...*', '.P...', '..B..', '.....', '*.K.*'] },
	'elephant.river': { at: [0, 3], rows: ['x...x', '.....', '..B..', '.....', '*...*'] },
	'advisor.move': { at: [2, 6], rows: ['x.x..', '.A...', 'x.*..', '..K..'] },
	'general.move': { at: [2, 6], rows: ['..x..', '.*K*.', '..*..', '.....'] },
	'general.face': {
		at: [3, 2],
		rows: ['.k.', '...', '...', '...', '...', '.xK'],
		arrows: [{ from: [2, 5], to: [1, 5], refused: true }],
	},
	'check.give': {
		at: [2, 0],
		rows: ['..k..', '.....', '.....', '.....', 'R.*..'],
		arrows: [{ from: [0, 4], to: [2, 4] }],
	},
	'check.pin': {
		at: [2, 5],
		rows: ['..r..', '.....', '.xR..', '.....', '..K..'],
		arrows: [{ from: [2, 2], to: [1, 2], refused: true }],
	},
	'check.escape': {
		at: [2, 5],
		rows: ['..r..', '.....', 'R.*..', '.....', '.*K..'],
		arrows: [
			{ from: [0, 2], to: [2, 2] },
			{ from: [2, 4], to: [1, 4] },
		],
	},
	'mate.one': {
		at: [2, 0],
		rows: ['.aka.', '..#..', '.*P..', '.....', 'N....'],
		arrows: [{ from: [0, 4], to: [1, 2] }],
	},
	'mate.noMoves': {
		at: [2, 0],
		rows: ['.k#..', '.#*..', '..P..', '.....'],
		arrows: [{ from: [2, 2], to: [2, 1] }],
	},
	'mate.horseCannon': {
		at: [2, 0],
		rows: ['.#k#.', '..#..', '..N..', '.....', '.....', 'C.*..'],
		arrows: [{ from: [0, 5], to: [2, 5] }],
	},
	'mate.doubleChariot': {
		at: [2, 0],
		rows: ['.#k#*', 'R.#..', '.....', '....R'],
		arrows: [{ from: [4, 3], to: [4, 0] }],
	},
	'mate.doubleCannon': {
		at: [2, 0],
		rows: ['.aka.', '..#..', '.....', 'C.*..', '.....', '..C..'],
		arrows: [{ from: [0, 3], to: [2, 3] }],
	},
	'open.cannon': {
		at: [1, 3],
		rows: ['...p...', '.......', '.......', '...P...', '...*..C'],
		arrows: [{ from: [6, 4], to: [3, 4] }],
	},
	'open.horse': {
		at: [4, 6],
		rows: ['P....', '..*..', '.....', '...N.'],
		arrows: [{ from: [3, 3], to: [2, 1] }],
	},
	'open.chariot': {
		at: [6, 5],
		rows: ['...', 'P.P', 'N..', '...', '.*R'],
		arrows: [{ from: [2, 4], to: [1, 4] }],
	},
	'open.guard': {
		at: [3, 2],
		rows: ['.c.', '.p.', '...', '...', '...', '...', '.*.', 'AK.'],
		arrows: [{ from: [0, 7], to: [1, 6] }],
	},
	'mid.loose': {
		at: [2, 3],
		rows: ['.n...', '....p', '.R..c'],
		arrows: [{ from: [1, 2], to: [1, 0] }],
	},
	'mid.value': {
		at: [3, 2],
		rows: ['p..', 'r..', '...', '.N.'],
		arrows: [{ from: [1, 3], to: [0, 1] }],
	},
	'mid.checkTake': {
		at: [3, 0],
		rows: ['k...n', '.....', '..R..'],
		arrows: [{ from: [2, 2], to: [2, 0] }],
	},
	'mid.discover': {
		at: [3, 0],
		rows: ['.k.', '...', '...', '.N.', '...', '.R.'],
		arrows: [{ from: [1, 3], to: [0, 1] }],
	},
};

/** Reads a diagram's rows into board points; a row of the wrong length or an unknown character throws. */
function parseDiagram(source: DiagramSource): Diagram {
	const [file, rank] = source.at;
	const files = source.rows[0]?.length ?? 0;
	const ranks = source.rows.length;
	if (file + files > FILES || rank + ranks > RANKS) throw new Error('diagram leaves the board');
	const pieces: { at: Square; piece: Piece }[] = [];
	const marks: { at: Square; mark: Mark }[] = [];
	source.rows.forEach((row, r) => {
		if (row.length !== files) throw new Error(`row ${r} is ${row.length} wide, not ${files}`);
		[...row].forEach((ch, c) => {
			const at = square(file + c, rank + r);
			const kind = KIND_OF[ch.toLowerCase()];
			const mark = MARK_OF[ch];
			if (kind)
				pieces.push({ at, piece: { kind, side: ch === ch.toUpperCase() ? 'red' : 'black' } });
			else if (mark) marks.push({ at, mark });
			else if (ch !== '.') throw new Error(`unknown point '${ch}'`);
		});
	});
	const point = ([c, r]: Cell): Square => square(file + c, rank + r);
	const arrows = (source.arrows ?? []).map((a) => ({
		from: point(a.from),
		to: point(a.to),
		refused: a.refused === true,
	}));
	return { file, rank, files, ranks, pieces, marks, arrows };
}

const DIAGRAMS = Object.fromEntries(
	Object.entries(SOURCES).map(([id, source]) => [id, parseDiagram(source)]),
) as Readonly<Record<RuleId, Diagram>>;

export function ruleDiagram(id: RuleId): Diagram {
	return DIAGRAMS[id];
}

/** Whether a board point falls inside the diagram's window. */
export function inWindow(d: Diagram, at: Square): boolean {
	return (
		fileOf(at) >= d.file &&
		fileOf(at) < d.file + d.files &&
		rankOf(at) >= d.rank &&
		rankOf(at) < d.rank + d.ranks
	);
}
