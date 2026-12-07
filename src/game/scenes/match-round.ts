import type { GameContext } from '@zp/nibble';
import type { Level } from '../config';
import { markHintUsed, playMove, type RoundState, startRound, verdict } from '../logic/round-state';
import { allowedMoves, isMoveKey, moveKey, parseMoveKey } from '../logic/xiangqi';
import { type KeptGame, type Profile, withGame } from '../persistence';

/** A full game has no revive: two more moves mean nothing in a game of a hundred. The Save keeps it after each move (`keepGame`). */
export const FULL_GAME_ROUND = { revives: 0 } as const;

type SaveContext = Pick<GameContext<undefined, Profile>, 'save'>;

/** A new seed per game, so two games at one level play out differently. */
const matchSeed = (): number => Math.floor(Math.random() * 0x7fffffff);

/**
 * `kept` played again on `level`, the game still on; null when `level` is no full game, it is another level's game, a
 * game that ended, or a move is not one the round allows (a Save from another build, or a hand edit). With black to
 * move, the bot's seeded reply is the one the player already saw.
 */
export function resumeRound(level: Level, kept: KeptGame): RoundState | null {
	if (level.kind !== 'match' || kept.level !== level.id) return null;
	let state = startRound(level, kept.seed);
	for (const key of kept.moves) {
		if (!isMoveKey(key)) return null;
		const { from } = parseMoveKey(key);
		const move = allowedMoves(state.trail, state.position, from).find((m) => moveKey(m) === key);
		if (!move) return null;
		state = playMove(state, move);
	}
	if (verdict(state)) return null;
	return kept.hintUsed ? markHintUsed(state) : state;
}

/**
 * The round `level` starts with. A full game: the one the Save keeps for it, played again to where it stood, else a
 * new game with a new seed. Any other level: its own round.
 */
export function startLevel(ctx: SaveContext, level: Level): RoundState {
	if (level.kind !== 'match') return startRound(level);
	return keptRound(ctx, level) ?? startRound(level, matchSeed());
}

/** The game the Save keeps for `level`, played again to where it stood; null when it keeps none that loads. */
export function keptRound(ctx: SaveContext, level: Level): RoundState | null {
	const kept = ctx.save.get().game;
	return kept ? resumeRound(level, kept) : null;
}

/**
 * Keeps a full game in the Save as it starts and after each move: a phone may close the app at any time. A game that
 * ended is not kept: the Save keeps the move before, so a Home tap before the end is reported leaves the move to play.
 */
export function keepGame(ctx: SaveContext, state: RoundState): void {
	const { level, seed, history, hintUsed } = state;
	if (level.kind !== 'match' || verdict(state)) return;
	ctx.save.update((p) => withGame(p, { level: level.id, seed, moves: history, hintUsed }));
}

/** The full game of `level` ended, or starts again: nothing to go on with. Another level's kept game stays. */
export const dropGame = (ctx: SaveContext, level: number): void =>
	ctx.save.update((p) => (p.game?.level === level ? withGame(p, null) : p));
