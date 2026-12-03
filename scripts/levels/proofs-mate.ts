import type { Level } from '../../src/game/config/index.ts';
import {
	applyMove,
	attackedBy,
	fileOf,
	inCheck,
	type Kind,
	legalMoves,
	moveKey,
	type Position,
	rankOf,
	type Square,
	safetyRefusals,
	square,
} from '../../src/game/logic/xiangqi/index.ts';
import {
	attacksOf,
	between,
	chebyshev,
	generalOf,
	piecesBetween,
	redPlies,
	squaresOf,
} from './geometry.ts';
import { lastPly } from './proof-kit.ts';
import type { RecipeKey } from './recipe.ts';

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

/** Some black move on the stored line is refused only because the Generals would face each other. */
export const blackFacing = (level: Level): boolean =>
	redPlies(level).some(({ after }) => safetyRefusals(after).some((r) => r.why === 'facing'));

/** How far the last red move's piece stands from the black General. */
const checkDistance = (level: Level): number => {
	const last = lastPly(level);
	return last ? chebyshev(last.move.to, generalOf(last.after.board, 'black')) : 0;
};

/**
 * Each classic mate as one sentence on the final position, as the generator proves it:
 * - Horse-behind-Cannon: a Cannon gives mate over a red Horse, which stands within two points of the General.
 * - Double Chariot: one Chariot gives mate while the other covers a point the General would flee to.
 * - Double Cannon: a Cannon gives mate over the other red Cannon.
 * - Facing General: the red General covers, along an open file, a point the black General would flee to.
 * - Horse at the trough: a Horse gives mate from the third file, second rank of black's side.
 * - Soldier mate: a Soldier gives mate.
 * - Bottom-rank Chariot: a Chariot gives mate along black's back rank.
 *
 * The first mates cover every escape by a red piece's own attack, never by the red General's file, which L95
 * teaches (review S1); the second opens with a check.
 */
export const MATE_PROOFS: Partial<Record<RecipeKey, Proof>> = {
	'learn:mate.one': (l) => !blackFacing(l),
	'familiar:mate.one': (l) => {
		const first = redPlies(l)[0];
		return !!first && inCheck(first.after, 'black') && !blackFacing(l);
	},
	'mate.horseCannon': mate((end, c) => {
		const bg = generalOf(end.board, 'black');
		const h = screenAt(end, c);
		const near = chebyshev(h, bg) <= 2;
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
	'mate.soldier': mate((end, c) => kindAt(end, c) === 'soldier'),
	'mate.bottomChariot': mate((end, c) => {
		const bg = generalOf(end.board, 'black');
		return kindAt(end, c) === 'chariot' && rankOf(c) === 0 && rankOf(bg) === 0;
	}),
};

export const CHECK_PROOFS: Partial<Record<RecipeKey, Proof>> = {
	// The first check comes from at least 2 points away.
	'learn:check.give': (l) => checkDistance(l) >= 2,
	// The checking piece stands where black cannot take it, while another check in its place would lose its piece.
	'check.safe': (level) => {
		const last = redPlies(level).at(-1);
		if (!last || attackedBy(last.after, 'black').has(last.move.to)) return false;
		return legalMoves(last.before).some((m) => {
			if (moveKey(m) === moveKey(last.move)) return false;
			const after = applyMove(last.before, m).position;
			return inCheck(after, 'black') && attackedBy(after, 'black').has(m.to);
		});
	},
};
