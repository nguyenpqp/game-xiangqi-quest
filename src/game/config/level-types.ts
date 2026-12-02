import type { Kind, MoveKey, Square } from '../logic/xiangqi';
import type { Lesson } from './lessons';

export type Goal =
	| { type: 'capture'; square: Square }
	| { type: 'reach'; square: Square }
	| { type: 'check' }
	| { type: 'mate' }
	| { type: 'captureAll' };

/** An endgame bot's level, 1 the weakest; the goal card shows it. */
export type Strength = 1 | 2 | 3 | 4 | 5;

/**
 * How black plays off the solution (every style replays the stored defence on it); line: a shallow search. An
 * endgame has no solution: its bot plays at its Strength from the first move.
 */
export type BotStyle = 'line' | 'flee' | 'fight' | Strength;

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
	focus?: { files: [number, number]; ranks: [number, number] };
	teach?: Kind;
	/** A tempting red move the Undo tutorial makes the player play and take back. */
	bait?: MoveKey;
	/** What a saga level teaches; endless levels teach nothing new. */
	lesson?: Lesson;
}

/** The bot's Strength on an endgame; null on every other level. */
export const endgameStrength = (level: Level): Strength | null =>
	level.kind === 'endgame' && typeof level.bot === 'number' ? level.bot : null;
