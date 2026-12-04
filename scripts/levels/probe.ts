import { CURRICULUM, movesRange, rowOf } from '../../src/game/config/index.ts';
import { attempt } from './build.ts';
import { attemptEndgame, sagaSpec } from './endgame.ts';
import { sagaRecipe, unplanned } from './plan.ts';
import { MAX_ATTEMPTS } from './pool.ts';
import { recipeKeyOf } from './recipe.ts';

/**
 * Prints, for each saga row given (all when none), its role, rules and recipe, then how many attempts its first
 * level took, its board and how long; an endgame row tries its endgame generator's attempts, so a recipe that
 * rarely hits shows before a full run. Gives each row at most `seconds`
 * and the pool's MAX_ATTEMPTS, with the pool's seeds: a hit here is the level the full run finds, and a miss at
 * MAX_ATTEMPTS fails it. Ends with the rows that name no recipe yet.
 * Run: node --import ./scripts/levels/hooks.ts scripts/levels/probe.ts [seconds] [id ...]
 */
const [seconds = 60, ...ids] = process.argv.slice(2).map(Number);
for (const id of ids.length ? ids : CURRICULUM.map((r) => r.id)) {
	const row = rowOf(id);
	const endgame = row ? sagaSpec(row) : null;
	const recipe = sagaRecipe(id);
	const tryOne = endgame
		? (i: number) => attemptEndgame(endgame, i)
		: recipe && ((i: number) => attempt(recipe, `saga-${id}-${i}`)?.level ?? null);
	if (!row || !tryOne) continue;
	const started = performance.now();
	const spent = () => (performance.now() - started) / 1000;
	let hit = -1;
	let fen = '';
	let i = 0;
	for (; hit < 0 && spent() < seconds && i < MAX_ATTEMPTS; i++) {
		const found = tryOne(i);
		if (found) [hit, fen] = [i, `${found.fen} in ${found.minMoves}`];
	}
	const result = hit < 0 ? `MISS after ${i}` : `hit at ${hit} ${fen}`;
	const moves = movesRange(row).join('–');
	console.log(
		`saga-${id} ${row.role} ${row.rules.join(',') || 'all'} ${moves} [${recipeKeyOf(row)}]: ${result} in ${spent().toFixed(1)} s`,
	);
}
console.log(`puzzle rows with no recipe: ${unplanned.rows.join(' ') || 'none'}`);
if (unplanned.recipes.length) console.log(`recipes with no row: ${unplanned.recipes.join(' ')}`);
