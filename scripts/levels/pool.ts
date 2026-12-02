import { availableParallelism } from 'node:os';
import { Worker } from 'node:worker_threads';
import type { Candidate } from './build.ts';
import type { Job } from './plan.ts';
import type { Task } from './worker.ts';

export interface Pool {
	run<T>(task: Task): Promise<T>;
	close(): Promise<void>;
	size: number;
}

/**
 * Worker threads that each run one task at a time; they inherit Node's `--import` hooks. Half the
 * cores by default, so the machine stays usable while levels generate.
 */
export function createPool(size = Math.max(1, Math.floor(availableParallelism() / 2))): Pool {
	const workers = Array.from(
		{ length: size },
		() => new Worker(new URL('./worker.ts', import.meta.url)),
	);
	const idle = [...workers];
	const waiting: ((w: Worker) => void)[] = [];
	const take = () =>
		new Promise<Worker>((resolve) => {
			const w = idle.pop();
			if (w) resolve(w);
			else waiting.push(resolve);
		});
	const give = (w: Worker) => {
		const next = waiting.shift();
		if (next) next(w);
		else idle.push(w);
	};
	return {
		size,
		async run<T>(task: Task): Promise<T> {
			const w = await take();
			try {
				return await new Promise<T>((resolve, reject) => {
					w.once('message', resolve);
					w.once('error', reject);
					// A worker thread, not a window: there is no target origin.
					// oxlint-disable-next-line unicorn/require-post-message-target-origin
					w.postMessage(task);
				});
			} finally {
				w.removeAllListeners('error');
				give(w);
			}
		},
		close: async () => {
			await Promise.all(workers.map((w) => w.terminate()));
		},
	};
}

export const MAX_ATTEMPTS = 200_000;

/**
 * Runs attempts of every job in parallel and returns, per job, its first `need(job)` accepted
 * candidates in attempt order. Successes count only over a run of finished attempts from the
 * first, so timing never changes which candidates come back.
 */
export async function collect(
	pool: Pool,
	list: readonly Job[],
	need: (job: Job) => number,
): Promise<Map<string, Candidate[]>> {
	const states = list.map((job) => ({
		job,
		need: need(job),
		next: 0,
		busy: 0,
		/** Attempts 0..prefix-1 have all finished; `found` of them succeeded. */
		prefix: 0,
		found: 0,
		results: [] as (Candidate | null)[],
	}));
	type State = (typeof states)[number];
	const done = (s: State): boolean => s.found >= s.need;
	const pick = (): State | undefined =>
		states.filter((s) => !done(s)).sort((a, b) => a.busy - b.busy)[0];
	const lane = async (): Promise<void> => {
		for (let s = pick(); s; s = pick()) {
			const index = s.next++;
			if (index >= MAX_ATTEMPTS)
				throw new Error(`${s.job.name}: no ${s.need} levels in ${MAX_ATTEMPTS} attempts`);
			s.busy++;
			s.results[index] = await pool.run<Candidate | null>({
				type: 'attempt',
				job: s.job.name,
				index,
			});
			s.busy--;
			const wasDone = done(s);
			for (let r = s.results[s.prefix]; r !== undefined && !done(s); r = s.results[s.prefix]) {
				if (r) s.found++;
				s.prefix++;
			}
			if (!wasDone && done(s))
				console.log(`${s.job.name}: ${s.need} found in ${s.prefix} attempts`);
		}
	};
	await Promise.all(Array.from({ length: pool.size }, lane));
	return new Map(
		states.map((s) => [
			s.job.name,
			s.results.slice(0, s.prefix).filter((r): r is Candidate => r !== null),
		]),
	);
}
