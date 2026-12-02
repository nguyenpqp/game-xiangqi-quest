import { type Kind, parseFen } from '../logic/xiangqi';
import type { Level } from './level-types';
import { sagaLevels } from './levels';
import { isWelcome, WELCOME_LEVEL } from './welcome-level';

/** Card order when one level meets several kinds: the General first, the rest as a player learns them. */
const MEET_ORDER: readonly Kind[] = [
	'general',
	'chariot',
	'cannon',
	'horse',
	'soldier',
	'elephant',
	'advisor',
];

export function kindsOn(level: Level): Set<Kind> {
	return new Set(parseFen(level.fen).board.flatMap((piece) => (piece ? [piece.kind] : [])));
}

/**
 * The level id where the player first sees each kind, red or black: the welcome meets the two Generals and the pieces
 * on its own board, then each other kind is met on the first saga level whose board holds it.
 */
const FIRST_MET: ReadonlyMap<Kind, number> = (() => {
	const met = new Map<Kind, number>([['general', WELCOME_LEVEL.id]]);
	for (const level of [WELCOME_LEVEL, ...sagaLevels])
		for (const kind of kindsOn(level)) if (!met.has(kind)) met.set(kind, level.id);
	return met;
})();

/**
 * The kinds whose short meet card this level shows: the kinds first met here, except the one the level teaches in
 * full. Endless levels meet nothing.
 */
export function meetsAt(level: Level): Kind[] {
	if (!isWelcome(level.id) && !sagaLevels.includes(level)) return [];
	return MEET_ORDER.filter((kind) => FIRST_MET.get(kind) === level.id && kind !== level.teach);
}
