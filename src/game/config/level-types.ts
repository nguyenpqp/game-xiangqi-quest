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
 * How black plays off a puzzle's or a boss's solution (every style replays the stored defence on it); line: a shallow
 * search.
 */
export type BotStyle = 'line' | 'flee' | 'fight';

interface LevelShape {
	id: number;
	fen: string;
	goal: Goal;
	moveLimit: number;
	/** Red moves in the shortest win; on an endgame, the most the hint's engine needed against the level's bot. */
	minMoves: number;
	/** Red and black moves in turn, red first; a boss level may leave it empty, a round played out against the bot does. */
	solution: MoveKey[];
	teach?: Kind;
	/** A tempting red move the Undo tutorial makes the player play and take back. */
	bait?: MoveKey;
}

/**
 * A puzzle or a boss has a stored line. An endgame and a full game are played out against the bot from the first move:
 * no stored line, a forced win not proven. An endgame's bot plays at a Strength, a full game's at a Rung.
 */
export type Level = LevelShape &
	(
		| { kind: 'puzzle' | 'boss'; bot: BotStyle }
		| { kind: 'endgame'; bot: Strength }
		| { kind: 'match'; bot: Rung }
	);

/** A level with a stored line, as the puzzle generator makes it. */
export type PuzzleLevel = Extract<Level, { kind: 'puzzle' | 'boss' }>;

/** The bot's Strength on an endgame; null on every other level. */
export const endgameStrength = (level: Level): Strength | null =>
	level.kind === 'endgame' ? level.bot : null;
