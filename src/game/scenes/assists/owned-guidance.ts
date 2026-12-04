import type { GameContext } from '@zp/nibble';
import {
	ideaAt,
	isWelcome,
	type Level,
	meetsAt,
	PICTURE_STAGE,
	pieceStage,
	REPEAT_FROM,
	sagaLevels,
} from '../../config';
import { boosters } from '../../persistence';
import { BOOSTER_IDS } from './booster-info';

/** The welcome's Tutorials: the basics, then its one move. */
export const BASICS = 'tutorial.basics';
export const WELCOME_MOVE = 'tutorial.welcome';

/** The first saga level of each round kind played out against the bot: it shows that kind's card. */
const FIRST_ROUND = new Map(
	(['endgame', 'match'] as const).map((kind) => [
		sagaLevels.find((l) => l.kind === kind)?.id,
		`intro.${kind}`,
	]),
);

/** The first level whose pieces show a smaller picture: it shows the Pictures card. */
const FIRST_SMALLER_PICTURE = sagaLevels.find((l) => pieceStage(l.id) !== PICTURE_STAGE)?.id;

/**
 * The Seen ids of the guidance a level owns: each play of that level clears them, so it shows as on the first time,
 * and every level can be tested again and again. Elsewhere Seen still shows each one once, to a player who never
 * played its level.
 */
export function ownedGuidance(level: Level): string[] {
	const ids = meetsAt(level).map((kind) => `meet.${kind}`);
	if (isWelcome(level.id)) return [...ids, BASICS, WELCOME_MOVE];
	if (level.teach) ids.push(`intro.${level.teach}`, `tutorial.${level.teach}`);
	if (level.id === FIRST_SMALLER_PICTURE) ids.push('intro.pictures');
	const round = FIRST_ROUND.get(level.id);
	if (round) ids.push(round);
	if (level.id === REPEAT_FROM) ids.push('intro.repeat');
	const idea = ideaAt(level.id);
	if (idea) ids.push(`idea.${idea}`);
	for (const id of BOOSTER_IDS)
		if (boosters.items[id]?.unlockAt === level.id) ids.push(`tutorial.booster.${id}`);
	return ids;
}

/** At the start of each round: the guidance its level owns shows again. */
export function showOwnedGuidance(ctx: Pick<GameContext, 'seen'>, level: Level): void {
	for (const id of ownedGuidance(level)) ctx.seen.clear(id);
}
