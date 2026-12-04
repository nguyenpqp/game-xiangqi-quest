/** The endgame's lines, and the result notes on the Xiangqi rules a beginner trips on there. */
export const ENDGAME_EN = {
	'board.goal.endgame': 'Checkmate the bot · Difficulty {level}/{top}',
	'board.goalCard.endgame': 'Endgame vs the bot · Difficulty {level} of {top}',
	'assist.endgameOutOfMoves':
		'Out of moves! The bot held out. Checkmate it before your moves run out to win.',
	'round.stalemateWin': 'The bot had no legal move left. In Xiangqi that loses, so you win!',
	'round.stalemateLoss': 'Your pieces had no legal move left. In Xiangqi that loses.',
	'round.matedLoss': 'Checkmate! Your General had no way out of check.',
} as const;

export const ENDGAME_VI = {
	'board.goal.endgame': 'Chiếu hết bot · Độ khó {level}/{top}',
	'board.goalCard.endgame': 'Tàn cuộc đấu bot · Độ khó {level}/{top}',
	'assist.endgameOutOfMoves':
		'Hết nước đi! Bot đã cầm cự được. Hãy chiếu hết bot trước khi hết nước đi để thắng.',
	'round.stalemateWin': 'Bot hết nước đi hợp lệ. Trong cờ tướng, bên đó thua, nên bạn thắng!',
	'round.stalemateLoss': 'Quân của bạn hết nước đi hợp lệ. Trong cờ tướng, bên đó thua.',
	'round.matedLoss': 'Chiếu hết! Tướng của bạn không còn đường thoát.',
} as const;
