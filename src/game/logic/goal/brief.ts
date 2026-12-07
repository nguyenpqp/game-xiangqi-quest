import {
	endgameStrength,
	type Goal,
	isIdea,
	type Level,
	type LevelRow,
	matchRung,
	type Odds,
	type RuleId,
	rowOf,
	TOP_RUNG,
	TOP_STRENGTH,
	versusBot,
} from '../../config';
import { t } from '../../i18n';
import type { Kind, Position, Square } from '../xiangqi';

const GOAL_TEXT = {
	capture: 'board.goal.capture',
	reach: 'board.goal.reach',
	check: 'board.goal.check',
	mate: 'board.goal.mate',
	captureAll: 'board.goal.captureAll',
} as const;

/** The goal line above the board. A mate won by leaving black no move must not say checkmate. */
export function goalLabel({ id, goal }: Pick<Level, 'id' | 'goal'>): string {
	const noMoves = goal.type === 'mate' && rowOf(id)?.rules.includes('mate.noMoves');
	return t(noMoves ? 'board.goal.noMoves' : GOAL_TEXT[goal.type]);
}

/** The line above the board: the goal, or vs the bot the goal with the bot's level out of the top one. */
export function infoLabel(level: Level): string {
	const strength = versusBot(level);
	if (!strength) return goalLabel(level);
	const top = matchRung(level) ? TOP_RUNG : TOP_STRENGTH;
	return t('board.goal.endgame', { level: strength, top });
}

/** A review card names this many of its row's rules at most, so the line stays short enough to read. */
const REVIEW_RULES = 2;
/** Between the rules a review card names; a card too narrow for the line breaks it only here. */
export const TOPIC_SEP = ' · ';

/**
 * The goal card's small line over the goal: on a saga level what its row teaches, by the row's role; vs the bot
 * the bot's level, after black's missing pieces on an odds game; nothing on the endless bank.
 * `row` is the level's own unless a test gives one.
 */
export function cardTopic(
	level: Level,
	row: LevelRow | undefined = rowOf(level.id),
): string | null {
	const strength = endgameStrength(level);
	if (strength) return t('board.goalCard.endgame', { level: strength, top: TOP_STRENGTH });
	const rung = matchRung(level);
	const odds = row?.play?.kind === 'match' ? row.play.odds : undefined;
	if (rung && odds)
		return t('match.cardOdds', { pieces: oddsList(odds), level: rung, top: TOP_RUNG });
	if (rung) return t('match.card', { level: rung, top: TOP_RUNG });
	if (!row) return null;
	if (row.role === 'learn' && row.shows)
		return t('board.goalCard.capture', { piece: t(`intro.${row.topic as Kind}.title`) });
	switch (row.role) {
		case 'learn':
		case 'familiar': {
			const rule = row.rules[0] as RuleId;
			const key = row.role === 'learn' && isIdea(rule) ? 'idea' : row.role;
			return t(`board.goalCard.${key}`, { rule: t(`rule.${rule}.name`) });
		}
		case 'combine':
			return t('board.goalCard.lesson', { lesson: t(`learn.${row.theme}`) });
		case 'review':
			return t('board.goalCard.review', {
				rules: row.rules
					.slice(0, REVIEW_RULES)
					.map((rule) => t(`rule.${rule}.name`))
					.join(TOPIC_SEP),
			});
		case 'boss':
			return t('learn.boss');
	}
}

/** Black's missing pieces, a kind once with its count: "2 Chariots, 1 Horse". */
function oddsList(odds: Odds): string {
	const counts = new Map<Kind, number>();
	for (const kind of odds) counts.set(kind, (counts.get(kind) ?? 0) + 1);
	return [...counts]
		.map(([kind, count]) => t('match.oddsPiece', { count, piece: t(`intro.${kind}.title`) }))
		.join(', ');
}

/** The goal card's line: the goal, naming the black piece to capture, and the moves it may take. */
export function goalBrief(
	level: Pick<Level, 'id' | 'goal' | 'moveLimit'>,
	position: Position,
): string {
	const { goal, moveLimit } = level;
	const target = goal.type === 'capture' ? position.board[goal.square] : null;
	const what = target
		? t('board.goal.captureKind', { piece: t(`intro.${target.kind}.title`) })
		: goalLabel(level);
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
