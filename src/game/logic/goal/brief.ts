import { endgameStrength, type Goal, type Level, matchStrength, versusBot } from '../../config';
import { t } from '../../i18n';
import type { Position, Square } from '../xiangqi';

const GOAL_TEXT = {
	capture: 'board.goal.capture',
	reach: 'board.goal.reach',
	check: 'board.goal.check',
	mate: 'board.goal.mate',
	captureAll: 'board.goal.captureAll',
} as const;

/** The goal line above the board. */
export const goalLabel = (goal: Goal): string => t(GOAL_TEXT[goal.type]);

/** The line above the board: the goal, or vs the bot the goal with the bot's level. */
export function infoLabel(level: Level): string {
	const strength = versusBot(level);
	return strength ? t('board.goal.endgame', { level: strength }) : goalLabel(level.goal);
}

/** The goal card's small line over the goal: the lesson a saga level teaches, the bot's level vs the bot. */
export function cardTopic(level: Level): string | null {
	const strength = endgameStrength(level);
	if (strength) return t('board.goalCard.endgame', { level: strength });
	const match = matchStrength(level);
	if (match) return t('match.card', { level: match });
	return level.lesson ? t('board.goalCard.lesson', { lesson: t(`learn.${level.lesson}`) }) : null;
}

/** The goal card's line: the goal, naming the black piece to capture, and the moves it may take. */
export function goalBrief(goal: Goal, moveLimit: number, position: Position): string {
	const target = goal.type === 'capture' ? position.board[goal.square] : null;
	const what = target
		? t('board.goal.captureKind', { piece: t(`intro.${target.kind}.title`) })
		: goalLabel(goal);
	return t('board.goal.within', { goal: what, count: moveLimit });
}

/** The squares the goal points at: its square, the black General to check or mate, or every black piece to take. */
export function goalSquares(goal: Goal, position: Position): Square[] {
	if (goal.type === 'capture' || goal.type === 'reach') return [goal.square];
	return position.board.flatMap((p, sq) => {
		if (p?.side !== 'black') return [];
		const general = p.kind === 'general';
		return general === (goal.type !== 'captureAll') ? [sq] : [];
	});
}
