import { parseFen, START_FEN, toFen } from '../logic/xiangqi';
import { CHAPTER_SCENES, type ChapterScene, sceneOf } from './chapter-scenes';
import { chapterOn, SAGA_SIZE, type Topic } from './chapters';
import { CURRICULUM } from './curriculum';
import { endgameStrength, type Level, type Rung, type Strength } from './level-types';
import { MATCH_STAR_MOVES, type MatchPlay, type Odds } from './playout';

/**
 * The Console mode of a full game vs the bot. The kit keeps Progress and stars per mode, so a full game never moves
 * the saga's. The Console must accept it before a submit.
 */
export const MATCH_MODE = 'bot';

/** A full game's level id: above every saga and endless id the board keys on, so it plays as an endless level. */
const MATCH_ID = 10_000;

/** A full game needs check, mate and "no legal move loses": all taught by the end of this chapter. */
export const MATCH_OPENS_AFTER: Topic = 'mate1';

export const MATCH_LEVELS: readonly Strength[] = [1, 2, 3, 4, 5];

export const RUNGS: readonly Rung[] = [1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12];

/** The strongest rung: it also gives red's Hint in a full game. */
export const TOP_RUNG = RUNGS[RUNGS.length - 1] as Rung;

/** The rung each picker level plays, Novice to Master. */
export const PICKER_RUNGS: Readonly<Record<Strength, Rung>> = { 1: 3, 2: 7, 3: 9, 4: 10, 5: 12 };

/** Red moves before a full game ends in a draw: it ends a game that never repeats a position and never mates. */
export const MATCH_MOVE_CAP = 100;

/** "Play the bot" shows on the map once the saga's next level is past the gate chapter's boss. */
export const matchOpen = (sagaNext: number): boolean =>
	sagaNext > chapterOn(MATCH_OPENS_AFTER).last;

/** The start position less black's `odds`; of two pieces of a kind, the one on file a side goes first. */
function oddsFen(odds: Odds): string {
	const position = parseFen(START_FEN);
	const board = [...position.board];
	for (const kind of odds) {
		const square = board.findIndex((p) => p?.side === 'black' && p.kind === kind);
		if (square < 0) throw new Error(`Black has no ${kind} left to give as odds`);
		board[square] = null;
	}
	return toFen({ ...position, board });
}

/** Full game `id` as `play` says: red, the player, moves first. */
export const matchOf = (id: number, { rung, odds = [] }: MatchPlay): Level => ({
	id,
	kind: 'match',
	fen: odds.length ? oddsFen(odds) : START_FEN,
	goal: { type: 'mate' },
	moveLimit: MATCH_MOVE_CAP,
	minMoves: MATCH_STAR_MOVES,
	bot: rung,
	solution: [],
});

/** The picker's full game at the bot's level `d`, from the start position. */
export const matchLevel = (d: Strength): Level => matchOf(MATCH_ID + d, { rung: PICKER_RUNGS[d] });

/** A full game the picker started: it plays in the bot's own mode, apart from the saga, and keeps no fail streak. */
export const isPickerGame = (level: Level): boolean =>
	level.kind === 'match' && level.id > SAGA_SIZE;

/** The bot's rung on a full game; null on every other level. */
export const matchRung = (level: Level): Rung | null => (level.kind === 'match' ? level.bot : null);

/** The first saga level played out against the bot, with no stored line. */
export const PLAYOUT_FROM = (CURRICULUM.find((r) => r.play) as { id: number }).id;

/** The saga's first play-out brings its round alone; the repeat rules come one level later, their own new thing. */
export const REPEAT_FROM = PLAYOUT_FROM + 1;

/**
 * A round under the repeat rules: a third occurrence of a position draws, a third perpetual check is banned. Every full
 * game, and the saga's endgames from `REPEAT_FROM`. The endless endgames keep the rules their bank was proven under.
 */
export const repeatRules = (level: Level): boolean =>
	level.kind === 'match' ||
	(level.kind === 'endgame' && level.id >= REPEAT_FROM && level.id <= SAGA_SIZE);

/** The bot's level on a round played out against the bot, an endgame or a full game; null on a puzzle. */
export const versusBot = (level: Level): Rung | null => endgameStrength(level) ?? matchRung(level);

const MATCH_SCENE = CHAPTER_SCENES.find((s) => s.topic === 'general') as ChapterScene;

/** The scene behind a level's board: the picker's full game plays in the palace, any other level in `sceneOf` its id. */
export const boardSceneOf = (level: Level): ChapterScene =>
	isPickerGame(level) ? MATCH_SCENE : sceneOf(level.id);
