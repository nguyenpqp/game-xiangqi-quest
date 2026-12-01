import { defineStrings } from '@zp/nibble/library/i18n';

/**
 * Every text the game shows, in `en`, `vi`, `pt`, `th` and `id`: node_modules/@zp/nibble/docs/reference/strings.md.
 * Thai carries U+200B between words, where a wrapped Thai line breaks.
 */
export const t = defineStrings({
	en: {
		'title.start': 'Hello world!\nTap to start',
		'round.give_up': 'Give up',
		'reward.revive': 'A second chance',
		'intro.howto.title': 'How to play',
		'intro.howto.text': 'Tap +1 for points.\nGive up ends the round.',
	},
	vi: {
		'title.start': 'Xin chào!\nChạm để bắt đầu',
		'round.give_up': 'Bỏ cuộc',
		'reward.revive': 'Thêm một cơ hội',
		'intro.howto.title': 'Cách chơi',
		'intro.howto.text': 'Chạm +1 để ghi điểm.\nBỏ cuộc để kết thúc ván.',
	},
	pt: {
		'title.start': 'Olá!\nToque para começar',
		'round.give_up': 'Desistir',
		'reward.revive': 'Uma segunda chance',
		'intro.howto.title': 'Como jogar',
		'intro.howto.text': 'Toque em +1 para ganhar pontos.\nDesistir encerra a rodada.',
	},
	th: {
		'title.start': 'สวัสดี!\nแตะ​เพื่อ​เริ่ม',
		'round.give_up': 'ยอมแพ้',
		'reward.revive': 'โอกาส​อีก​ครั้ง',
		'intro.howto.title': 'วิธี​เล่น',
		'intro.howto.text': 'แตะ +1 เพื่อ​รับ​แต้ม\nยอมแพ้​เพื่อ​จบ​รอบ',
	},
	id: {
		'title.start': 'Halo!\nKetuk untuk mulai',
		'round.give_up': 'Menyerah',
		'reward.revive': 'Kesempatan kedua',
		'intro.howto.title': 'Cara bermain',
		'intro.howto.text': 'Ketuk +1 untuk poin.\nMenyerah mengakhiri ronde.',
	},
});
