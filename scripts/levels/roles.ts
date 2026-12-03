import {
	type Goal,
	type Level,
	type LevelRow,
	rowOf,
	type Theme,
} from '../../src/game/config/index.ts';

/** Spare moves past the fewest: an easy level must not fail on one slip. */
const SLACK: Readonly<Record<LevelRow['role'], number>> = {
	learn: 2,
	familiar: 2,
	combine: 1,
	review: 1,
	boss: 2,
};

/**
 * Themes that keep several key moves. A fork's captures, or two pieces that share the work, come in either order.
 * And where the target cannot run on a level of 3 moves or more, a late first move also wins in the move limit.
 */
const MANY_KEYS: ReadonlySet<Theme> = new Set<Theme>([
	'chariot.captureAll',
	'chariot.twoPrey',
	'chariot.review',
	'cannon.fork',
	'horse.fork',
	'horse.unblock',
	'cannon.withChariot',
	'cannon.overWall',
	'cannon.moveScreen',
	'cannon.twoScreens',
	'soldier.withChariot',
	'horse.withCannon',
	'advisor.withHorse',
	'advisor.withCannon',
	'advisor.guards',
	'general.combine',
]);

/** moveLimit = minMoves + slack, by the level's row; the endless bank keeps one. */
export const slackOf = (id: number): number => {
	const row = rowOf(id);
	return row ? SLACK[row.role] : 1;
};

/** One key move: every mate puzzle, the endless ones too, and each combine and review level but a fork or team theme. */
export function needsUniqueKey(id: number, kind: Level['kind'], goal: Goal['type']): boolean {
	if (kind !== 'puzzle') return false;
	if (goal === 'mate') return true;
	const row = rowOf(id);
	return (row?.role === 'combine' || row?.role === 'review') && !MANY_KEYS.has(row.theme);
}
