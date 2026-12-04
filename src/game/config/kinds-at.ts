import type { Kind } from '../logic/xiangqi';
import { CURRICULUM, type LevelRow, type RuleId } from './curriculum';

const KINDS: readonly Kind[] = [
	'general',
	'chariot',
	'soldier',
	'cannon',
	'horse',
	'elephant',
	'advisor',
];

/** The two pieces whose capture is a rule of its own; every other piece learns it on a `shows: 'capture'` row. */
const CAPTURE_RULE: Partial<Record<Kind, RuleId>> = {
	chariot: 'chariot.capture',
	cannon: 'cannon.screen',
};

/** The kinds whose black twin stands still on the first `TWIN_ROWS` rows of their chapter; the others meet black earlier. */
const TWIN_KINDS: readonly Kind[] = ['cannon', 'horse', 'elephant', 'advisor'];
const TWIN_ROWS = 4;

/** The kinds allowed at a level: the General, and each kind once its first row in `firsts` is reached. */
const kindsFrom =
	(...firsts: ReadonlyMap<Kind, number>[]) =>
	(id: number): ReadonlySet<Kind> =>
		new Set(
			KINDS.filter((k) => k === 'general' || firsts.some((f) => (f.get(k) ?? Infinity) <= id)),
		);

/** The kinds a table lets on the board, level by level; exported bound to the curriculum, a function for tests. */
export function kindsAt(rows: readonly LevelRow[]) {
	const firstRow = (test: (row: LevelRow, kind: Kind) => boolean): ReadonlyMap<Kind, number> =>
		new Map(
			KINDS.flatMap((kind) => {
				const id = rows.find((row) => test(row, kind))?.id;
				return id === undefined ? [] : [[kind, id] as const];
			}),
		);
	const opens = firstRow((row, kind) => row.topic === kind);
	const moves = firstRow((row, kind) => row.role === 'combine' && row.topic === kind);
	const met = firstRow((row, kind) => row.role === 'familiar' && row.meets === kind);
	const twins = new Map([...opens].filter(([kind]) => TWIN_KINDS.includes(kind)));
	const captures = firstRow(
		(row, kind) =>
			row.role === 'learn' &&
			(row.shows ? row.topic === kind : row.rules[0] === CAPTURE_RULE[kind]),
	);
	return {
		/** The level that teaches the kind's capture; undefined while the table has none. */
		captureLevelOf: (kind: Kind): number | undefined => captures.get(kind),
		/** Red kinds a board may hold: the General and each kind whose chapter has opened. */
		redKindsAt: kindsFrom(opens),
		/** Black kinds that may move: the General and each kind from its chapter's first combine row. */
		blackMovesAt: kindsFrom(moves),
		/** Black kinds a board may hold: those that may move, and each kind from its meet row or twin rows. */
		blackKindsAt: kindsFrom(moves, met, twins),
		/** The kind whose black twin level `id` must hold: on the first `TWIN_ROWS` rows of its chapter. */
		twinAt: (id: number): Kind | undefined =>
			[...twins].find(([, first]) => id >= first && id < first + TWIN_ROWS)?.[0],
	};
}

export const { captureLevelOf, redKindsAt, blackMovesAt, blackKindsAt, twinAt } =
	kindsAt(CURRICULUM);
