/** The endgame's lines, and the result notes on the Xiangqi rules a beginner trips on there. */
export const ENDGAME_EN = {
	'board.goal.endgame': 'Checkmate the bot · Level {level}/5',
	'board.goalCard.endgame': 'Endgame vs the bot · Level {level} of 5',
	'assist.endgameOutOfMoves':
		'Out of moves! The bot held out. Checkmate it before your moves run out to win.',
	'round.stalemateWin': 'The bot had no legal move left. In Xiangqi that loses, so you win!',
	'round.stalemateLoss': 'Your pieces had no legal move left. In Xiangqi that loses.',
	'round.matedLoss': 'Checkmate! Your General had no way out of check.',
} as const;

/** Waits for its translation. */
export const ENDGAME_VI = ENDGAME_EN;
