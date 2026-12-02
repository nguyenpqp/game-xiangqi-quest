import { attempt } from './build.ts';
import { jobs } from './plan.ts';

/**
 * Prints, for each saga job given (all when none), how many attempts its first level took and how long, so a
 * recipe that rarely hits shows before a full run. Stops a job after CAP attempts.
 * Run: node --import ./scripts/levels/hooks.ts scripts/levels/probe.ts [cap] [id ...]
 */
const [cap = 4000, ...ids] = process.argv.slice(2).map(Number);
const all = jobs().filter((j) => j.name.startsWith('saga-'));
const picked = ids.length ? all.filter((j) => ids.includes(Number(j.name.slice(5)))) : all;
for (const job of picked) {
	const started = performance.now();
	let hit = -1;
	for (let i = 0; i < cap && hit < 0; i++) if (attempt(job.recipe, `${job.name}-${i}`)) hit = i;
	const s = ((performance.now() - started) / 1000).toFixed(1);
	console.log(
		`${job.name} ${job.recipe.lesson}: ${hit < 0 ? `MISS after ${cap}` : `hit at ${hit}`} in ${s} s`,
	);
}
