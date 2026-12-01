import { setLangOverride } from '@zp/nibble/library/i18n';
import { afterEach, describe, expect, test } from 'vitest';
import { t } from './index';

afterEach(() => setLangOverride(undefined));

describe('the game text follows the language the portal picks', () => {
	test('en counts the moves left in the singular and the plural', () => {
		setLangOverride('en');
		expect(t('board.movesLeft', { count: 1 })).toBe('1 move left');
		expect(t('board.movesLeft', { count: 3 })).toBe('3 moves left');
	});

	test('vi', () => {
		setLangOverride('vi');
		expect(t('board.movesLeft', { count: 3 })).toBe('Còn 3 nước');
		expect(t('round.revive')).toBe('+2 nước đi');
	});

	test('a language the game does not ship falls back to en', () => {
		setLangOverride('pt');
		expect(t('round.revive')).toBe('+2 Moves');
	});
});
