import type { Kind } from '../logic/xiangqi';
import type { Rung, Strength } from './level-types';

/** Black's pieces a full game starts without: each entry takes one piece of that kind off. */
export type Odds = readonly Exclude<Kind, 'general'>[];

/** How a level is played as a full game: the bot's rung, and the pieces black gives as odds. */
export interface MatchPlay {
	readonly rung: Rung;
	readonly odds?: Odds;
}

/**
 * A saga row played out against the bot from the first move, with no stored line: an endgame at a Strength, whose
 * defence may be made to hold one `attacker`, or a full game.
 */
export type Play =
	| { readonly kind: 'endgame'; readonly strength: Strength; readonly attacker?: Kind }
	| ({ readonly kind: 'match' } & MatchPlay);

/** A full game's 3 stars: a win in this many red moves or fewer, with no Hint. */
export const MATCH_STAR_MOVES = 40;

/** The red moves the endgame Hint may need to mate: no puzzle in disguise, no long grind. */
export const ENDGAME_MOVES: readonly [number, number] = [5, 14];
