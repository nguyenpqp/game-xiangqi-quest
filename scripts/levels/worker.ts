import { parentPort } from 'node:worker_threads';
import type { Level } from '../../src/game/config/index.ts';
import { attempt, type Candidate } from './build.ts';
import { jobs } from './plan.ts';
import { problemsOf } from './verify.ts';

export type Task =
	| { type: 'attempt'; job: string; index: number }
	| { type: 'verify'; level: Level };

const recipes = new Map(jobs().map((j) => [j.name, j.recipe]));

function run(task: Task): Candidate | null | string[] {
	if (task.type === 'verify') return problemsOf(task.level);
	const recipe = recipes.get(task.job);
	if (!recipe) throw new Error(`no job named ${task.job}`);
	return attempt(recipe, `${task.job}-${task.index}`);
}

parentPort?.on('message', (task: Task) => {
	// A worker thread's port, not a window: there is no target origin.
	// oxlint-disable-next-line unicorn/require-post-message-target-origin
	parentPort?.postMessage(run(task));
});
