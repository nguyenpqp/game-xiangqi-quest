import { START_FEN } from '../logic/xiangqi';
import { CHAPTER_SCENES, type ChapterScene, sceneOf } from './chapter-scenes';
import { chapterOn, type Topic } from './chapters';
import { endgameStrength, type Level, type Strength } from './level-types';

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

/** Red moves before a full game ends in a draw: it ends a game that never repeats a position and never mates. */
export const MATCH_MOVE_CAP = 100;

/** "Play the bot" shows on the map once the saga's next level is past the gate chapter's boss. */
export const matchOpen = (sagaNext: number): boolean =>
	sagaNext > chapterOn(MATCH_OPENS_AFTER).last;

/** A full game from the start position at the bot's level `d`; red, the player, moves first. */
export const matchLevel = (d: Strength): Level => ({
	id: MATCH_ID + d,
	kind: 'match',
	fen: START_FEN,
	goal: { type: 'mate' },
	moveLimit: MATCH_MOVE_CAP,
	minMoves: 40,
	bot: d,
	solution: [],
});

/** The bot's level on a full game; null on every other level. */
export const matchStrength = (level: Level): Strength | null =>
	level.kind === 'match' && typeof level.bot === 'number' ? level.bot : null;

/** A round under the repeat rules: a third occurrence of a position draws, a third perpetual check is banned. */
export const repeatRules = (level: Level): boolean => matchStrength(level) !== null;

/** The bot's level on a round played out against the bot, an endgame or a full game; null on a puzzle. */
export const versusBot = (level: Level): Strength | null =>
	endgameStrength(level) ?? matchStrength(level);

const MATCH_SCENE = CHAPTER_SCENES.find((s) => s.topic === 'general') as ChapterScene;

/** The scene behind a level's board: a full game plays in the palace, any other level in `sceneOf` its id. */
export const boardSceneOf = (level: Level): ChapterScene =>
	level.kind === 'match' ? MATCH_SCENE : sceneOf(level.id);
