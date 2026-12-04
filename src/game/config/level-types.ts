import type { Kind, MoveKey, Square } from '../logic/xiangqi';

export type Goal =
	| { type: 'capture'; square: Square }
	| { type: 'reach'; square: Square }
	| { type: 'check' }
	| { type: 'mate' }
	| { type: 'captureAll' };

/** An endgame bot's level, 1 the weakest; the goal card shows it. */
export type Strength = 1 | 2 | 3 | 4 | 5;

/** The strongest endgame bot: it also gives red's endgame hint. */
export const TOP_STRENGTH: Strength = 5;

/** A full-game bot's rung, 1 the weakest: a number on the one full-game bot, as a Strength is on an endgame. */
export type Rung = 1 | 2 | 3 | 4 | 5 | 6 | 7 | 8 | 9 | 10 | 11 | 12;

/**
 * How black plays off the solution (every style replays the stored defence on it); line: a shallow search. An
 * endgame has no solution: its bot plays at its Strength from the first move, a full game at its Rung. An
 * endgame's is a Strength, 1 to 5.
 */
export type BotStyle = 'line' | 'flee' | 'fight' | Rung;

export interface Level {
	id: number;
	/** An endgame is played out against the bot: no stored solution, a forced win not proven. */
	kind: 'puzzle' | 'boss' | 'endgame' | 'match';
	fen: string;
	goal: Goal;
	moveLimit: number;
	/** Red moves in the shortest win; on an endgame, the most the hint's engine needed against the level's bot. */
	minMoves: number;
	bot: BotStyle;
	/** Red and black moves in turn, red first; a boss level may leave it empty, an endgame does. */
	solution: MoveKey[];
	teach?: Kind;
	/** A tempting red move the Undo tutorial makes the player play and take back. */
	bait?: MoveKey;
}

/** The bot's Strength on an endgame; null on every other level. */
export const endgameStrength = (level: Level): Strength | null =>
	level.kind === 'endgame' && typeof level.bot === 'number' ? (level.bot as Strength) : null;
