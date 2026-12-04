import { readFileSync, writeFileSync } from 'node:fs';
import { endlessLevels, type Level, sagaLevels } from '../../src/game/config/index.ts';
import { sagaJob } from './plan.ts';
import { collect, createPool } from './pool.ts';
import { problemsOf } from './verify.ts';

/**
 * Generates new levels for the saga ids given, on one worker thread, from the same recipes as
 * `pnpm levels`, and replaces only those entries in saga.ts. A position already in the bank is
 * skipped; with --keep-board, a redone level may keep its own, so only its other fields change.
 * Run biome format on saga.ts after it.
 * Run: node --import ./scripts/levels/hooks.ts scripts/levels/redo.ts [--keep-board] 7 8 21
 */
const SAGA_FILE = new URL('../../src/game/config/levels/saga.ts', import.meta.url);

const args = process.argv.slice(2);
const keepBoard = args.includes('--keep-board');
const ids = args.filter((a) => a !== '--keep-board').map(Number);
const kept = sagaLevels.filter((l) => !keepBoard || !ids.includes(l.id));
const used = new Set([...kept, ...endlessLevels].map((l) => l.fen));
const pool = createPool(1);
const fresh: Level[] = [];
try {
	for (const id of ids) {
		const job = sagaJob(id);
		if (!job) throw new Error(`saga row ${id} names no recipe`);
		// collect restarts from attempt 0, so double the count on a miss to bound the repeated work.
		for (let need = 1; ; need *= 2) {
			const found = (await collect(pool, [job], () => need)).get(job.name) ?? [];
			const pick = found.find((c) => !used.has(c.level.fen));
			if (!pick) continue;
			used.add(pick.level.fen);
			fresh.push({ id, ...pick.level });
			break;
		}
	}
} finally {
	await pool.close();
}

const problems = fresh.flatMap(problemsOf);
if (problems.length > 0) throw new Error(`levels failed verification:\n${problems.join('\n')}`);
let text = readFileSync(SAGA_FILE, 'utf8');
for (const level of fresh) {
	const at = text.indexOf(`\t{\n\t\tid: ${level.id},\n`);
	const end = text.indexOf('\n\t},', at);
	if (at < 0 || end < 0) throw new Error(`level ${level.id} not found in saga.ts`);
	text = `${text.slice(0, at)}\t${JSON.stringify(level)},${text.slice(end + '\n\t},'.length)}`;
	console.log(JSON.stringify(level));
}
writeFileSync(SAGA_FILE, text);
