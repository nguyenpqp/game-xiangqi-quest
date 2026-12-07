import type { GameContext } from '@zp/nibble';
import type { Scene } from 'phaser';
import { isWelcome, WELCOME_LEVEL, WELCOME_MODE } from '../config';
import type { Profile } from '../persistence';
import type { BoardRound } from './assists/round-assists';
import { markerNode, WELCOME_SEEN } from './map-journey';
import { WELCOME_NODE } from './map-layout';
import { dropGame, FULL_GAME_ROUND } from './match-round';
import { offerJump, routeNext } from './result-jump';
import { sagaProgress } from './saga-progress';
import { SCENE_MAP } from './scene-keys';

type RoundContext = Pick<GameContext<undefined, Profile>, 'begin' | 'seen' | 'progress' | 'save'>;

/**
 * Begins the board's round. The kit's level ids start at 1, so the welcome is a score round that ends with `leave`:
 * it records no Progress, stars or best, in a mode of its own so the saga's Progress still reads after it. A saga or endless level is a level round whose Next goes through the map, so
 * the player sees the walk (and a boss scene) before the next level. A `fullGame` plays as `FULL_GAME_ROUND`; the kit's
 * Restart and Replay play the same level again as a new game, so the kept one is dropped first.
 */
export function beginRound(
	scene: Scene,
	ctx: RoundContext,
	level: number,
	busy: () => boolean,
	fullGame = false,
): BoardRound {
	// Phaser keeps the map's last data when start gets none, so `{}` drops a `level` from the boot.
	const home = () => scene.scene.start(SCENE_MAP, {});
	if (isWelcome(level))
		return ctx.begin({
			mode: WELCOME_MODE,
			play: () => scene.scene.restart({ level }),
			home,
			busy,
		});
	offerJump(level, sagaProgress(ctx).next);
	return ctx.begin({
		level,
		play: (next) => {
			if (next !== level) {
				scene.scene.start(SCENE_MAP, { playAfter: routeNext(next) });
				return;
			}
			dropGame(ctx, level);
			scene.scene.restart({ level });
		},
		home,
		busy,
		...(fullGame ? FULL_GAME_ROUND : {}),
	});
}

/**
 * The welcome is over. The first win walks the map's marker from the welcome's node to level 1, which then starts by
 * itself ("màn 0 sang màn 1 tự nhảy luôn"); a later win goes back to the map; a loss starts the welcome's board again.
 */
export async function endWelcome(
	scene: Scene,
	ctx: RoundContext,
	round: BoardRound,
	won: boolean,
	celebration?: Promise<void>,
): Promise<void> {
	const { next } = sagaProgress(ctx);
	const walk = won && markerNode(next, (id) => ctx.seen.has(id)) === WELCOME_NODE;
	if (won) ctx.seen.mark(WELCOME_SEEN);
	await celebration?.catch(() => undefined);
	// Home during the celebration already left the board.
	if (!scene.sys.isActive()) return;
	round.leave();
	if (!won) scene.scene.restart({ level: WELCOME_LEVEL.id });
	else scene.scene.start(SCENE_MAP, walk ? { walkFrom: WELCOME_NODE, playAfter: next } : {});
}
