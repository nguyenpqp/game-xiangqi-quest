import type { Lesson, Level } from '../../src/game/config/index.ts';
import {
	applyMove,
	attackedBy,
	fileOf,
	inCheck,
	type Kind,
	legalMoves,
	moveKey,
	type Position,
	parseFen,
	rankOf,
	type Square,
	square,
} from '../../src/game/logic/xiangqi/index.ts';
import { attacksOf, between, generalOf, piecesBetween, redPlies, squaresOf } from './geometry.ts';

type Proof = (level: Level) => boolean;

/** The position the solution ends on. */
const endOf = (level: Level): Position | null => redPlies(level).at(-1)?.after ?? null;

/** Red pieces that attack the black General. */
const checkersOf = (pos: Position): Square[] => {
	const bg = generalOf(pos.board, 'black');
	return squaresOf(pos.board, 'red').filter((sq) => attacksOf(pos.board, sq).includes(bg));
};

const kindAt = (pos: Position, sq: Square): Kind | undefined => pos.board[sq]?.kind;

/** Points beside the black General in its palace that no black piece holds: where it would flee. */
const flightsOf = (pos: Position): Square[] => {
	const bg = generalOf(pos.board, 'black');
	const [f, r] = [fileOf(bg), rankOf(bg)];
	return [
		[f - 1, r],
		[f + 1, r],
		[f, r - 1],
		[f, r + 1],
	]
		.filter(([nf = 0, nr = 0]) => nf >= 3 && nf <= 5 && nr >= 0 && nr <= 2)
		.map(([nf = 0, nr = 0]) => square(nf, nr))
		.filter((sq) => pos.board[sq]?.side !== 'black');
};

/** The square of the one screen between a Cannon that gives check and the black General. */
const screenAt = (pos: Position, cannon: Square): Square =>
	between(cannon, generalOf(pos.board, 'black'))?.find((sq) => pos.board[sq]) ?? -1;

/** Some piece giving mate at the end matches. */
const mate =
	(shape: (end: Position, checker: Square) => boolean): Proof =>
	(level) => {
		const end = endOf(level);
		return level.goal.type === 'mate' && !!end && checkersOf(end).some((c) => shape(end, c));
	};

const at = (sq: Square, cells: [number, number][]) =>
	cells.some(([f, r]) => fileOf(sq) === f && rankOf(sq) === r);

/**
 * Each classic mate as one sentence on the final position, as the generator proves it:
 * - Iron Bolt: a Chariot or Soldier on the palace's bottom centre gives mate to a General beside it, backed by the
 *   red General along the open centre file.
 * - Horse-behind-Cannon: a Cannon gives mate over a red Horse, which stands within two points of the General.
 * - Double Chariot: one Chariot gives mate while the other covers a point the General would flee to.
 * - Double Cannon: a Cannon gives mate over the other red Cannon.
 * - Smothered palace: a Cannon gives mate to a General hemmed in by two of its own pieces beside it.
 * - Facing General: the red General covers, along an open file, a point the black General would flee to.
 * - Horse at the trough: a Horse gives mate from the third file, second rank of black's side.
 * - Fishing Horse: a Horse on the third file, third rank covers a flight point while a Chariot gives mate.
 * - Soldier mate: a Soldier gives mate.
 * - Corner Horse: a Horse gives mate from an outer corner of the black palace.
 * - Bottom-rank Chariot: a Chariot gives mate along black's back rank.
 */
export const MATE_PROOFS: Record<Extract<Lesson, `mate.${string}`>, Proof> = {
	'mate.ironBolt': mate((end, c) => {
		const g = generalOf(end.board, 'red');
		const bg = generalOf(end.board, 'black');
		const bolt = (kindAt(end, c) === 'chariot' || kindAt(end, c) === 'soldier') && at(c, [[4, 0]]);
		return (
			bolt &&
			at(bg, [
				[3, 0],
				[5, 0],
			]) &&
			fileOf(g) === 4 &&
			piecesBetween(end.board, g, c)?.length === 0
		);
	}),
	'mate.horseCannon': mate((end, c) => {
		const bg = generalOf(end.board, 'black');
		const h = screenAt(end, c);
		const near = Math.max(Math.abs(fileOf(h) - fileOf(bg)), Math.abs(rankOf(h) - rankOf(bg))) <= 2;
		return (
			kindAt(end, c) === 'cannon' &&
			end.board[h]?.side === 'red' &&
			kindAt(end, h) === 'horse' &&
			near
		);
	}),
	'mate.doubleChariot': mate((end, c) => {
		if (kindAt(end, c) !== 'chariot') return false;
		const other = squaresOf(end.board, 'red', 'chariot').find((s) => s !== c);
		return (
			other !== undefined && flightsOf(end).some((f) => attacksOf(end.board, other).includes(f))
		);
	}),
	'mate.doubleCannon': mate((end, c) => {
		const s = screenAt(end, c);
		return (
			kindAt(end, c) === 'cannon' && end.board[s]?.side === 'red' && kindAt(end, s) === 'cannon'
		);
	}),
	'mate.smothered': mate((end, c) => {
		const bg = generalOf(end.board, 'black');
		const own = [bg - 1, bg + 1, bg - 9, bg + 9].filter(
			(sq) =>
				Math.abs(fileOf(sq) - fileOf(bg)) + Math.abs(rankOf(sq) - rankOf(bg)) === 1 &&
				end.board[sq]?.side === 'black',
		);
		return kindAt(end, c) === 'cannon' && own.length >= 2;
	}),
	'mate.faceGeneral': mate((end) => {
		const g = generalOf(end.board, 'red');
		return flightsOf(end).some(
			(f) => fileOf(f) === fileOf(g) && piecesBetween(end.board, g, f)?.length === 0,
		);
	}),
	'mate.trough': mate(
		(end, c) =>
			kindAt(end, c) === 'horse' &&
			at(c, [
				[2, 1],
				[6, 1],
			]),
	),
	'mate.fishing': mate((end, c) => {
		if (kindAt(end, c) !== 'chariot') return false;
		const horses = squaresOf(end.board, 'red', 'horse').filter((h) =>
			at(h, [
				[2, 2],
				[6, 2],
			]),
		);
		return horses.some((h) => flightsOf(end).some((f) => attacksOf(end.board, h).includes(f)));
	}),
	'mate.soldier': mate((end, c) => kindAt(end, c) === 'soldier'),
	'mate.cornerHorse': mate(
		(end, c) =>
			kindAt(end, c) === 'horse' &&
			at(c, [
				[3, 2],
				[5, 2],
			]),
	),
	'mate.bottomChariot': mate((end, c) => {
		const bg = generalOf(end.board, 'black');
		return kindAt(end, c) === 'chariot' && rankOf(c) === 0 && rankOf(bg) === 0;
	}),
};

/** The last red move gives check with a piece of `kind`. */
const checksWith =
	(kind: Kind): Proof =>
	(level) => {
		const end = endOf(level);
		return !!end && checkersOf(end).some((c) => kindAt(end, c) === kind);
	};

export const CHECK_PROOFS: Record<Extract<Lesson, `check.${string}`>, Proof> = {
	'check.chariot': checksWith('chariot'),
	'check.horse': checksWith('horse'),
	'check.cannon': checksWith('cannon'),
	'check.soldier': checksWith('soldier'),
	// The checking piece stands where black cannot take it, while another check at the start would lose its piece.
	'check.safe': (level) => {
		const last = redPlies(level).at(-1);
		if (!last || attackedBy(last.after, 'black').has(last.move.to)) return false;
		const start = parseFen(level.fen);
		return legalMoves(start).some((m) => {
			if (moveKey(m) === level.solution[0]) return false;
			const after = applyMove(start, m).position;
			return inCheck(after, 'black') && attackedBy(after, 'black').has(m.to);
		});
	},
	'check.double': (level) => {
		const end = endOf(level);
		return !!end && checkersOf(end).length >= 2;
	},
	'check.in2': (level) => level.minMoves === 2,
};
