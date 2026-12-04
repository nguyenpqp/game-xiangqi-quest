import { parentPort } from 'node:worker_threads';
import type { Level } from '../../src/game/config/index.ts';
import { attempt, type Candidate } from './build.ts';
import { attemptEndgame, type EndgameSpec, endgameProblems } from './endgame.ts';
import { jobs } from './plan.ts';
import { problemsOf } from './verify.ts';

export type Task =
	| { type: 'attempt'; job: string; index: number }
	| { type: 'verify'; level: Level }
	| { type: 'endgame'; spec: EndgameSpec; attempt: number }
	| { type: 'verifyEndgame'; level: Level; spec: EndgameSpec };

const recipes = new Map(jobs().map((j) => [j.name, j.recipe]));

function run(task: Task): Candidate | Level | null | string[] {
	if (task.type === 'verify') return problemsOf(task.level);
	if (task.type === 'endgame') return attemptEndgame(task.spec, task.attempt);
	if (task.type === 'verifyEndgame') return endgameProblems(task.level, task.spec);
	const recipe = recipes.get(task.job);
	if (!recipe) throw new Error(`no job named ${task.job}`);
	return attempt(recipe, `${task.job}-${task.index}`);
}

parentPort?.on('message', (task: Task) => {
	// A worker thread's port, not a window: there is no target origin.
	// oxlint-disable-next-line unicorn/require-post-message-target-origin
	parentPort?.postMessage(run(task));
});
