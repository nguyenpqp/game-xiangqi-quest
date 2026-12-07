import { applyMove, inCheck, legalCaptures, legalMoves } from './rules';
import { ownHalf, pushTargets } from './targets';
import { type Kind, type Move, type Position, rankOf, SQUARES, type Square } from './types';

const CHASERS: ReadonlySet<Kind> = new Set(['chariot', 'cannon', 'horse']);

/** The legal captures of the side to move by a Chariot, a Cannon or a Horse. */
const attacks = (pos: Position): Move[] =>
	legalCaptures(pos).filter((m) => CHASERS.has(pos.board[m.from]?.kind as Kind));

/** The captures of a Chariot, Cannon or Horse of the side to move by their kind's rule, check and pins ignored. */
function reach(pos: Position): Move[] {
	const out: Move[] = [];
	const buf: Square[] = [];
	for (let from = 0; from < SQUARES; from++) {
		const p = pos.board[from];
		if (p?.side !== pos.turn || !CHASERS.has(p.kind)) continue;
		buf.length = 0;
		pushTargets(pos.board, from, buf, false);
		for (const to of buf) if (pos.board[to]) out.push({ from, to });
	}
	return out;
}

/**
 * The `from>to` attacks of the mover before `move`, the moved piece at its new square. In check its only legal captures
 * answer the check, so its threats then ignore check and pins: an escape does not make old threats new.
 */
function threats(before: Position, move: Move): Set<string> {
	const pairs = inCheck(before, before.turn) ? reach(before) : attacks(before);
	return new Set(pairs.map(({ from, to }) => `${from === move.from ? move.to : from}>${to}`));
}

/** No piece of the target's side can legally take back on `to` after `capture`. */
const unguarded = (pos: Position, capture: Move): boolean =>
	!legalMoves(applyMove(pos, capture).position).some((m) => m.to === capture.to);

/**
 * The squares, after `move`, of the enemy pieces it chases: the narrow form of the chase rule in SPEC §8. An attack is a
 * legal capture, so a pinned piece attacks nothing. A new attack is one the mover did not make before (`threats`).
 */
export function chasedBy(before: Position, move: Move): Square[] {
	const after = applyMove(before, move).position;
	if (inCheck(after, after.turn)) return [];
	const old = threats(before, move);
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
