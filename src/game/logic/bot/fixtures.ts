import { type BotStyle, type Level, SAGA_SIZE } from '../../config';
import type { MoveKey } from '../xiangqi';

/** A boss at `id`; the default is the saga's last level, where black may move every kind. */
export const levelOf = (bot: BotStyle, solution: MoveKey[] = [], id = SAGA_SIZE): Level => ({
	id,
	kind: 'boss',
	fen: '',
	goal: { type: 'mate' },
	moveLimit: 9,
	minMoves: 1,
	bot,
	solution,
});

/** Black to move; only i9i0 mates (the a1 chariot holds rank 1, the d9 general holds file d). */
export const MATE_IN_ONE = '3k4r/9/9/9/9/9/9/9/r8/4K4 b - - 0 1';
/** Black to move; the red chariot on a3 hangs to the black chariot on a9. */
export const HANGING_CHARIOT = 'r3k4/9/9/9/9/9/R8/9/9/3K5 b - - 0 1';
/** Black to move; a9a3 takes a soldier and loses the chariot to the red chariot on a0. */
export const POISONED_SOLDIER = 'r2k5/9/9/9/9/9/P8/9/9/R3K4 b - - 0 1';
/** Black to move; the black chariot on a5 stands on the red chariot's file. */
export const CHARIOT_ATTACKED = '4k4/9/9/9/r8/9/9/9/9/R2K5 b - - 0 1';
/** A full board in the middle game, black to move: a wide tree for budget tests. */
export const MIDDLE_GAME =
	'r1bakab1r/9/1cn3nc1/p1p1p1p1p/9/9/P1P1P1P1P/1CN3NC1/9/R1BAKAB1R b - - 0 1';
