/** Chapter 13, A whole game: its region, its cutscene, the cards of its rounds, and the stuck player's free Hint. */
export const GAME_EN = {
	'map.region.game': 'Lantern Citadel',
	'cutscene.game.title': 'A whole game',
	'cutscene.game': 'No fixed answer now. Play the bot from the first move to checkmate.',
	'learn.game.finish': 'Finish the game',
	'learn.game.odds': 'A whole game with odds',
	'learn.game.full': 'A whole game',
	'intro.endgame.title': 'Play it out',
	'intro.endgame.text':
		'No fixed answer: the bot fights back. Checkmate it before your moves run out. Hint shows a strong move.',
	'intro.match.title': 'A whole game',
	'intro.match.text':
		'All your pieces, from the start. Checkmate within 100 moves, or the game is a draw.',
	'assist.freeHint': 'Hint is free on this level now.',
} as const;

export const GAME_VI: Record<keyof typeof GAME_EN, string> = {
	'map.region.game': 'Thành Hoa Đăng',
	'cutscene.game.title': 'Một ván đầy đủ',
	'cutscene.game':
		'Giờ không còn đáp án cố định. Hãy đấu với bot từ nước đi đầu tiên đến khi chiếu hết.',
	'learn.game.finish': 'Hoàn thành ván cờ',
	'learn.game.odds': 'Ván đầy đủ, bot thiếu quân',
	'learn.game.full': 'Ván đầy đủ',
	'intro.endgame.title': 'Chơi đến cùng',
	'intro.endgame.text':
		'Không có đáp án cố định: bot sẽ đánh trả. Hãy chiếu hết bot trước khi hết nước đi. Gợi ý sẽ chỉ cho bạn một nước đi mạnh.',
	'intro.match.title': 'Ván đầy đủ',
	'intro.match.text':
		'Bạn có đủ quân ngay từ đầu. Hãy chiếu hết trong 100 nước, nếu không ván cờ sẽ hòa.',
	'assist.freeHint': 'Màn này giờ được Gợi ý miễn phí.',
};
