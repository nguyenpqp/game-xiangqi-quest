import type { RuleId } from '../../src/game/config/index.ts';
import { pieceValue } from '../../src/game/logic/bot/eval.ts';
import { generalSquare, reaches } from '../../src/game/logic/xiangqi/index.ts';
import { opensCheck, type Ply, retakable } from './geometry.ts';
import type { Showing } from './rules-shown.ts';

/** What red wins when black takes back: both pieces valued on the point of the capture. */
const gain = ({ piece, captured, move }: Ply): number =>
	captured ? pieceValue(captured, move.to) - pieceValue(piece, move.to) : 0;

/** The next red ply captures with the piece `ply` moved. */
const takesNext = (ply: Ply, next: Ply | undefined): boolean =>
	next?.captured != null && next.move.from === ply.move.to;

/** When a stored line shows each middle-game idea; an idea refuses no move, so only the line counts. */
export const MIDDLE_SHOWN: Readonly<
	Record<Extract<RuleId, `mid.${string}`>, (s: Showing) => boolean>
> = {
	'mid.loose': ({ plies }) => plies.some((p) => p.captured !== null && !retakable(p)),
	// A guarded piece taken by a cheaper one: black takes back and still loses on the trade.
	'mid.value': ({ plies }) => plies.some((p) => gain(p) > 0 && retakable(p)),
	// The moved piece checks with a quiet move, and next move it takes a piece that stood there through black's reply.
	'mid.checkTake': ({ plies }) =>
		plies.some((check, i) => {
			const take = plies[i + 1];
			return (
				check.captured === null &&
				reaches(check.after, check.move.to, generalSquare(check.after.board, 'black')) &&
				takesNext(check, take) &&
				check.after.board[take?.move.to ?? -1]?.side === 'black'
			);
		}),
	// A quiet move opens a line with check: the whole line, or followed by a capture by the piece that opened it.
	'mid.discover': ({ plies }) =>
		plies.some(
			(p, i) =>
				p.captured === null &&
				opensCheck(p.after, p.move.to) &&
				(plies.length === 1 || takesNext(p, plies[i + 1])),
		),
};
