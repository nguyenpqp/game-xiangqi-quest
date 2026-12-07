import { setLangOverride } from '@zp/nibble/library/i18n';
import { afterEach, describe, expect, it } from 'vitest';
import {
	CURRICULUM,
	type Goal,
	type Level,
	type LevelRow,
	learnLevelOf,
	levelById,
	matchOf,
	PLAYOUT_FROM,
	rowOf,
	sagaLevels,
} from '../../config';
import { t } from '../../i18n';
import { parseFen, parseMoveKey } from '../xiangqi';
import { cardTopic, goalBrief, goalLabel, goalSquares, infoLabel } from './index';

afterEach(() => setLangOverride(undefined));

const sq = (iccs: string): number => parseMoveKey(`${iccs}${iccs}`).from;
/** Black General d9, black Horse c2, black Cannon h7; red Chariot a0, red General e0. */
const position = parseFen('3k5/9/7c1/9/9/9/9/2n6/9/R3K4 w - - 0 1');
const goals: Record<Goal['type'], Goal> = {
	capture: { type: 'capture', square: sq('c2') },
	reach: { type: 'reach', square: sq('c5') },
	check: { type: 'check' },
	mate: { type: 'mate' },
	captureAll: { type: 'captureAll' },
};

describe('goalBrief: the card tells the player what to do before play starts', () => {
	it('names the black piece to capture and counts the moves', () => {
		setLangOverride('en');
		expect(goalBrief({ id: 0, goal: goals.capture }, position, 2)).toBe(
			'Capture the black Horse in 2 moves',
		);
		expect(goalBrief({ id: 0, goal: goals.mate }, position, 1)).toBe(
			'Checkmate the black General in 1 move',
		);
		setLangOverride('vi');
		expect(goalBrief({ id: 0, goal: goals.capture }, position, 2)).toBe(
			'Ăn quân Mã đen trong 2 nước',
		);
		expect(goalBrief({ id: 0, goal: goals.reach }, position, 3)).toBe(
			'Đưa một quân đến điểm được đánh dấu trong 3 nước',
		);
	});
	it('counts the moves red has left on a game resumed part way, not the level limit', () => {
		setLangOverride('en');
		const level = matchOf(143, { rung: 4 });
		const brief = goalBrief(level, parseFen(level.fen), 79);
		expect(brief).toContain('in 79 moves');
		expect(brief).not.toContain(`${level.moveLimit}`);
	});
});

// A win by leaving black no legal move is not a checkmate; a beginner told to checkmate would look for a check.
describe('goalLabel on the level that teaches a win with no moves left', () => {
	it('asks for no legal move, not a checkmate, there and only there', () => {
		setLangOverride('en');
		const noMoves = learnLevelOf('mate.noMoves');
		expect(goalLabel({ id: noMoves, goal: goals.mate })).toBe('Leave black no legal move');
		expect(goalLabel({ id: learnLevelOf('mate.one'), goal: goals.mate })).toBe(
			'Checkmate the black General',
		);
	});
});

describe('goalSquares: the flags of the card stand where the goal is', () => {
	it('capture and reach point at their square', () => {
		expect(goalSquares(goals.capture, position)).toEqual([sq('c2')]);
		expect(goalSquares(goals.reach, position)).toEqual([sq('c5')]);
	});

	it('check and mate point at the black General, not at red pieces', () => {
		expect(goalSquares(goals.check, position)).toEqual([sq('d9')]);
		expect(goalSquares(goals.mate, position)).toEqual([sq('d9')]);
	});

	it('capture all points at every black piece but the General, which it never has to take', () => {
		expect(goalSquares(goals.captureAll, position).sort()).toEqual([sq('h7'), sq('c2')].sort());
	});
});

describe('the endgame names the bot level the player faces', () => {
	const endgame = levelById(PLAYOUT_FROM + 2) as Level;
	const puzzle = sagaLevels.find((l) => l.kind === 'puzzle') as Level;

	it('shows the level above the board and on the card, and leaves a puzzle as it was', () => {
		setLangOverride('en');
		expect(infoLabel(endgame)).toBe(`Checkmate the bot · Difficulty ${endgame.bot}/5`);
		expect(cardTopic(endgame)).toBe(`Endgame vs the bot · Difficulty ${endgame.bot} of 5`);
		expect(infoLabel(puzzle)).toBe(goalLabel(puzzle));
	});
});

// A full game counts its bot on the 12 rungs, not on the endgame's 5: "7/5" would read as a broken scale.
it('a full game names its rung out of 12', () => {
	setLangOverride('en');
	const game = matchOf(0, { rung: 7 });
	expect(infoLabel(game)).toBe('Checkmate the bot · Difficulty 7/12');
	expect(cardTopic(game)).toBe('Full game vs the bot · Difficulty 7 of 12');
});

const matchCard = (row: LevelRow | undefined) =>
	row?.play?.kind === 'match' ? cardTopic(matchOf(row.id, row.play)) : null;

// An odds game is easier only because black starts short of pieces: a card that names just the bot hides why.
it('an odds game names what black is missing, and an even game does not', () => {
	setLangOverride('en');
	const games = CURRICULUM.filter((r) => r.play?.kind === 'match');
	const odds = games.filter((r) => r.play?.kind === 'match' && r.play.odds);
	expect(matchCard(odds[0])).toBe(
		'Bot without 2 Chariots, 2 Cannons, 2 Horses · Difficulty 2 of 12',
	);
	expect(matchCard(odds.at(-1))).toBe('Bot without 1 Chariot · Difficulty 2 of 12');
	expect(matchCard(games[odds.length])).toBe('Full game vs the bot · Difficulty 2 of 12');
});

const saga = (id: number) => ({ id }) as Level;

// "Lesson: Boss: ..." reads as a stutter: the boss line stands alone.
it('a boss card says Boss once', () => {
	setLangOverride('en');
	const boss = CURRICULUM.find((r) => r.role === 'boss' && !r.play);
	expect(cardTopic(saga(boss?.id ?? 0))).toBe('Boss: use all you learned');
});

describe('the goal card names what a saga level teaches', () => {
	it('names the rule with the Rulebook name on its learn and practice levels', () => {
		setLangOverride('en');
		const at = learnLevelOf('horse.leg');
		const name = t('rule.horse.leg.name');
		expect(cardTopic(saga(at))).toBe(`New rule: ${name}`);
		expect(cardTopic(saga(at + 1))).toBe(`Practice: ${name}`);
	});

	// A chapter's place name does not tell a beginner what to use; the Rulebook names of the rules do.
	it('names the rules a review level reviews, at most two, with their Rulebook names', () => {
		setLangOverride('en');
		const row = CURRICULUM.find((r) => r.role === 'review' && r.theme === 'horse.journey');
		expect(cardTopic(saga(row?.id ?? 0))).toBe(
			`Review: ${t('rule.horse.move.name')} · ${t('rule.horse.leg.name')}`,
		);
		const long = CURRICULUM.find((r) => r.role === 'review' && r.rules.length > 2);
		expect(cardTopic(saga(long?.id ?? 0))?.split(' · ')).toHaveLength(2);
	});

	// The capture row of a piece teaches no Rulebook rule, so its card names the piece and what is new about it.
	it('names the piece on the learn level of its capture', () => {
		const at = learnLevelOf('soldier.forward');
		const row = { ...(rowOf(at) as LevelRow), shows: 'capture' } as LevelRow;
		setLangOverride('en');
		expect(cardTopic(saga(at), row)).toBe('New: the Soldier captures');
		setLangOverride('vi');
		expect(cardTopic(saga(at), row)).toBe('Mới: Tốt ăn quân');
	});

	it('gives every saga level a line in each language', () => {
		for (const lang of ['en', 'vi'] as const) {
			setLangOverride(lang);
			const blank = CURRICULUM.filter((r) => !cardTopic(saga(r.id))?.trim());
			expect(blank.map((r) => r.id)).toEqual([]);
		}
	});
});
