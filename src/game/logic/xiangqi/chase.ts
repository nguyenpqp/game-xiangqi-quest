import { applyMove, inCheck, legalCaptures, legalMoves } from './rules';
import { ownHalf } from './targets';
import { type Kind, type Move, type Position, rankOf, type Square } from './types';

const CHASERS: ReadonlySet<Kind> = new Set(['chariot', 'cannon', 'horse']);

/** The legal captures of the side to move by a Chariot, a Cannon or a Horse. */
const attacks = (pos: Position): Move[] =>
	legalCaptures(pos).filter((m) => CHASERS.has(pos.board[m.from]?.kind as Kind));

/** No piece of the target's side can legally take back on `to` after `capture`. */
const unguarded = (pos: Position, capture: Move): boolean =>
	!legalMoves(applyMove(pos, capture).position).some((m) => m.to === capture.to);

/**
 * The squares, after `move`, of the enemy pieces it chases: the narrow form of the chase rule in SPEC §8. An attack is a
 * legal capture, so a pinned piece attacks nothing.
 */
export function chasedBy(before: Position, move: Move): Square[] {
	const after = applyMove(before, move).position;
	if (inCheck(after, after.turn)) return [];
	const moved = (sq: Square) => (sq === move.from ? move.to : sq);
	const old = new Set(attacks(before).map((m) => `${moved(m.from)}>${m.to}`));
	const again: Position = { board: after.board, turn: before.turn };
	const chased = new Set<Square>();
	for (const capture of attacks(again)) {
		const { from, to } = capture;
		const target = after.board[to];
		if (!target || chased.has(to) || old.has(`${from}>${to}`)) continue;
		if (target.kind === 'general') continue;
		if (target.kind === 'soldier' && ownHalf(target.side, rankOf(to))) continue;
		if (legalMoves(after, to).some((m) => m.to === from)) continue;
		const guardIgnored = target.kind === 'chariot' && after.board[from]?.kind !== 'chariot';
		if (guardIgnored || unguarded(again, capture)) chased.add(to);
	}
	return [...chased];
}
