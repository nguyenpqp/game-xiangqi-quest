import { defineStrings } from '@zp/nibble/library/i18n';

/** Every text the game shows, in `en` and `vi`: node_modules/@zp/nibble/docs/reference/strings.md. */
export const t = defineStrings({
	en: {
		'board.goal.capture': 'Capture the marked piece',
		'board.goal.reach': 'Move a piece onto the marked point',
		'board.goal.check': 'Put the black General in check',
		'board.goal.mate': 'Checkmate the black General',
		'board.goal.captureAll': 'Capture every black piece',
		'board.movesLeft': { one: '{count} move left', other: '{count} moves left' },
		'round.revive': '+2 Moves',
	},
	vi: {
		'board.goal.capture': 'Ăn quân được đánh dấu',
		'board.goal.reach': 'Đưa một quân đến điểm được đánh dấu',
		'board.goal.check': 'Chiếu tướng đen',
		'board.goal.mate': 'Chiếu bí tướng đen',
		'board.goal.captureAll': 'Ăn hết quân đen',
		'board.movesLeft': 'Còn {count} nước',
		'round.revive': '+2 nước đi',
	},
});
