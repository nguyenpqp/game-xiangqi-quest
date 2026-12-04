import type { GameContext, LevelRound } from '@zp/nibble';
import type { Scene } from 'phaser';
import {
	type Level,
	MATCH_LEVELS,
	MATCH_MODE,
	matchLevel,
	PICKER_RUNGS,
	type Strength,
	sagaLevels,
	TOP_RUNG,
} from '../config';
import { playableLevel } from './level-route';
import { clearJump } from './result-jump';
import { SCENE_MAP } from './scene-keys';

/** A full game has no revive, and Home asks first: the game is not saved. */
export const FULL_GAME_ROUND = { revives: 0, homeConfirm: 'match.leave' } as const;

/** What the board scene starts with: a level id, or a full game at the bot's level `match`. */
export interface BoardData {
	readonly level?: number;
	readonly match?: Strength;
}

/** The level `data` names; an unknown one plays saga level 1. */
export function boardLevel(data: BoardData): Level {
	if (data.match !== undefined) return matchLevel(data.match);
	return playableLevel(data.level ?? 1) ?? (sagaLevels[0] as Level);
}

/** A new seed per game, so two games at one level play out differently. */
export const matchSeed = (): number => Math.floor(Math.random() * 0x7fffffff);

/**
 * Begins a full game vs the bot at level `d`: a level round in the bot's own mode, so the kit keeps its stars apart and
 * the saga's Progress never moves. Replay plays `d` again; Next after a win plays `d + 1`, or the map after the top
 * level. No revive: two more moves mean nothing in a game of a hundred.
 */
export function beginMatch(
	scene: Scene,
	ctx: Pick<GameContext, 'begin'>,
	d: Strength,
	busy: () => boolean,
): LevelRound {
	const map = () => scene.scene.start(SCENE_MAP, {});
	clearJump();
	return ctx.begin({
		mode: MATCH_MODE,
		level: d,
		label: { key: 'match.label', params: { level: PICKER_RUNGS[d], top: TOP_RUNG } },
		...FULL_GAME_ROUND,
		play: (next) =>
			MATCH_LEVELS.includes(next as Strength)
				? scene.scene.restart({ match: next as Strength })
				: map(),
		home: map,
		busy,
	});
}
