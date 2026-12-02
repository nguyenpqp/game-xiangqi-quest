import type { Kind, MoveKey, Square } from '../logic/xiangqi';

export type Goal =
	| { type: 'capture'; square: Square }
	| { type: 'reach'; square: Square }
	| { type: 'check' }
	| { type: 'mate' }
	| { type: 'captureAll' };

/** How black plays off the solution (every style replays the stored defence on it); line: a shallow search. */
export type BotStyle = 'line' | 'flee' | 'fight';

export interface Level {
	id: number;
	kind: 'puzzle' | 'boss';
	fen: string;
	goal: Goal;
	moveLimit: number;
	/** Red moves in the shortest win. */
	minMoves: number;
	bot: BotStyle;
	/** Red and black moves in turn, red first; a boss level may leave it empty. */
	solution: MoveKey[];
	/** A red capture the bot punishes, so red can no longer win: the Undo tutorial plays it, then takes it back. */
	bait?: MoveKey;
	focus?: { files: [number, number]; ranks: [number, number] };
	teach?: Kind;
	/** A tempting red move the Undo tutorial makes the player play and take back. */
	bait?: MoveKey;
}
