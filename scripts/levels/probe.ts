import { attempt } from './build.ts';
import { jobs } from './plan.ts';
import { MAX_ATTEMPTS } from './pool.ts';

/**
 * Prints, for each saga job given (all when none), how many attempts its first level took and how long, so a
 * recipe that rarely hits shows before a full run. Gives each job at most `seconds` and the pool's MAX_ATTEMPTS,
 * with the pool's seeds: a hit here is the level the full run finds, and a miss at MAX_ATTEMPTS fails it.
 * Run: node --import ./scripts/levels/hooks.ts scripts/levels/probe.ts [seconds] [id ...]
 */
const [seconds = 60, ...ids] = process.argv.slice(2).map(Number);
const all = jobs().filter((j) => j.name.startsWith('saga-'));
const picked = ids.length ? all.filter((j) => ids.includes(Number(j.name.slice(5)))) : all;
for (const job of picked) {
	const started = performance.now();
	const spent = () => (performance.now() - started) / 1000;
	let hit = -1;
	let i = 0;
	for (; hit < 0 && spent() < seconds && i < MAX_ATTEMPTS; i++)
		if (attempt(job.recipe, `${job.name}-${i}`)) hit = i;
	const result = hit < 0 ? `MISS after ${i}` : `hit at ${hit}`;
	console.log(`${job.name} ${job.recipe.lesson}: ${result} in ${spent().toFixed(1)} s`);
}
