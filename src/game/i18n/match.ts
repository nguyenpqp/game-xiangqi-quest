/** The lines of a full game vs the bot, its repeat rules included. */
export const MATCH_EN = {
	'match.card': 'Full game vs the bot · Difficulty {level} of {top}',
	'match.cardOdds': 'Bot without {pieces} · Difficulty {level} of {top}',
	'match.oddsPiece': { one: '{count} {piece}', other: '{count} {piece}s' },
	'match.thinking': 'The bot is thinking…',
	'match.draw': 'Draw! 100 moves and no checkmate.',
	'intro.repeat.title': 'Repeat rules',
	'intro.repeat.text':
		'The same position three times is a draw. You may not check forever, and you may not chase one piece forever.',
	'assist.repeat.perpetualCheck': 'Same check twice. You may not give it a third time.',
	'assist.repeat.perpetualChase': 'Same chase twice. You may not chase this piece a third time.',
	'assist.repeat.draw': 'This position came twice. A third time is a draw.',
	'assist.why.perpetualCheck': 'Perpetual check is banned. Choose another move.',
	'assist.why.perpetualChase': 'Perpetual chase is banned. Choose another move.',
	'round.drawRepeat': 'Draw! The same position came 3 times.',
	'round.bannedLoss': 'You have no move left that is allowed.',
	'round.bannedWin': 'The bot has no move left that is allowed.',
} as const;

export const MATCH_VI = {
	'match.card': 'Ván đầy đủ với bot · Độ khó {level}/{top}',
	'match.cardOdds': 'Bot thiếu {pieces} · Độ khó {level}/{top}',
	'match.oddsPiece': '{count} {piece}',
	'match.thinking': 'Bot đang nghĩ…',
	'match.draw': 'Hòa! 100 nước mà chưa chiếu hết.',
	'intro.repeat.title': 'Luật lặp nước',
	'intro.repeat.text':
		'Cùng một thế cờ lặp lại ba lần là hòa. Không được chiếu dai. Không được đuổi dai một quân.',
	'assist.repeat.perpetualCheck': 'Nước chiếu này đã lặp hai lần. Không được chiếu lần thứ ba.',
	'assist.repeat.perpetualChase':
		'Nước đuổi này đã lặp hai lần. Không được đuổi quân này lần thứ ba.',
	'assist.repeat.draw': 'Thế cờ này đã lặp hai lần. Lần thứ ba là hòa.',
	'assist.why.perpetualCheck': 'Cấm chiếu dai. Hãy chọn nước đi khác.',
	'assist.why.perpetualChase': 'Cấm đuổi dai. Hãy chọn nước đi khác.',
	'round.drawRepeat': 'Hòa! Thế cờ lặp lại 3 lần.',
	'round.bannedLoss': 'Bạn không còn nước đi nào được phép.',
	'round.bannedWin': 'Bot không còn nước đi nào được phép.',
} as const;
