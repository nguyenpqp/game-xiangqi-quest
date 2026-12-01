import { setLangOverride } from '@zp/nibble/library/i18n';
import { afterEach, describe, expect, test } from 'vitest';
import { t } from './index';

afterEach(() => setLangOverride(undefined));

describe('the game text follows the language the portal picks', () => {
	test('vi', () => {
		setLangOverride('vi');
		expect(t('title.start')).toBe('Xin chào!\nChạm để bắt đầu');
		expect(t('round.give_up')).toBe('Bỏ cuộc');
	});

	test('pt, th and id', () => {
		setLangOverride('pt');
		expect(t('round.give_up')).toBe('Desistir');
		setLangOverride('th');
		expect(t('title.start')).toBe('สวัสดี!\nแตะ\u200Bเพื่อ\u200Bเริ่ม');
		setLangOverride('id');
		expect(t('round.give_up')).toBe('Menyerah');
	});

	test('en', () => {
		setLangOverride('en');
		expect(t('title.start')).toBe('Hello world!\nTap to start');
		expect(t('round.give_up')).toBe('Give up');
	});
});
