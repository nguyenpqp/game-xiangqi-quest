import { describe, expect, it } from 'vitest';
import { blackMovesAt, captureLevelOf } from '../../config';
import { moveKey, parseFen } from '../xiangqi';
import {
	FREE_CHARIOT,
	GENERAL_BOXED,
	levelOf,
	MIDDLE_GAME,
	SOLDIER_TAKES,
	STILL_SOLDIER_LEVEL,
} from './fixtures';
import { chooseMoveSync, repliesAt } from './index';

// The level solver and the Hint prove a win against `repliesAt`: a bot move outside it beats a proof the player trusts.
describe("repliesAt, black's replies the solver and the Hint judge a level by", () => {
	// A chapter 1 level: the Soldier stands still and the General captures nothing.
	const LOW = 4;
	const replies = (fen: string): string[] => repliesAt(LOW)(parseFen(fen)).map(moveKey);

	it('fixes the levels: the Soldier may not move and the General may not capture yet', () => {
		expect(blackMovesAt(LOW).has('soldier')).toBe(false);
		expect(blackMovesAt(STILL_SOLDIER_LEVEL).has('soldier')).toBe(false);
		expect(LOW).toBeLessThan(captureLevelOf('general') as number);
	});

	it('leaves out the still Soldier while the General can step', () => {
		expect(replies(SOLDIER_TAKES).sort()).toEqual(['e9e8', 'e9f9']);
	});

	it("leaves out the General's capture while it has a step", () => {
		expect(replies(FREE_CHARIOT)).toEqual(['e9f9']);
	});

	it('gives no reply when the General is boxed in: the still Soldier has the only legal move', () => {
		expect(replies(GENERAL_BOXED)).toEqual([]);
	});

	it.each(['line', 'flee', 'fight'] as const)(
		'%s: the bot plays only a move in the list',
		(style) => {
			const level = levelOf(style, [], LOW);
			for (const fen of [SOLDIER_TAKES, FREE_CHARIOT, MIDDLE_GAME]) {
				const list = replies(fen);
				for (let seed = 1; seed <= 20; seed++) {
					const move = moveKey(chooseMoveSync(level, parseFen(fen), [], { seed }));
					expect(list, `${fen} seed ${seed}`).toContain(move);
				}
			}
		},
	);
});
