import { readFileSync, writeFileSync } from 'node:fs';
import { type Level, sagaLevels } from '../../src/game/config/index.ts';
import { chooseMoveSync } from '../../src/game/logic/bot/index.ts';
import { playMove, startRound, verdict } from '../../src/game/logic/round-state/index.ts';
import {
	applyMove,
	inCheck,
	type Kind,
	legalMoves,
	type Move,
	type MoveKey,
	moveKey,
	type Position,
	parseFen,
	parseMoveKey,
} from '../../src/game/logic/xiangqi/index.ts';
import { slackOf } from './plan.ts';
import { BudgetExceeded, type RedFilter, Solver } from './solver.ts';

/**
 * Check is taught at level 37. For saga levels below it whose stored solution has a red move that
 * gives check, finds the shortest win with no red check against every black defence. A puzzle's
 * line moves only the piece kinds its old solution moved, since each block teaches one piece. `--write` stores it in saga.ts (solution, minMoves,
 * moveLimit). Also counts the levels where black can give red a check.
 * Run: node --import ./scripts/levels/hooks.ts scripts/levels/check-free.ts [--write]
 */
const TAUGHT_AT = 37;
/** Extra red moves past the old minimum the check-free search may look. */
const EXTRA_DEPTH = 4;
const BUDGET = 2_000_000;
const REACH_BUDGET = 200_000;
const SAGA_FILE = new URL('../../src/game/config/levels/saga.ts', import.meta.url);

const checkFree: RedFilter = (_, __, after) => !inCheck(after, 'black');

function replay(level: Level, solution: readonly MoveKey[]) {
	let pos = parseFen(level.fen);
	const red: { move: Move; check: boolean; kind: Kind | undefined }[] = [];
	const black: { check: boolean }[] = [];
	for (const key of solution) {
		const move = parseMoveKey(key);
		const after = applyMove(pos, move).position;
		if (pos.turn === 'red')
			red.push({ move, check: inCheck(after, 'black'), kind: pos.board[move.from]?.kind });
		else black.push({ check: inCheck(after, 'red') });
		pos = after;
	}
	return { red, black };
}

/** The round must be won on the last move and not before, as the game judges it. */
function playsAsWon(level: Level, solution: readonly MoveKey[]): boolean {
	let state = startRound(level);
	for (const [i, key] of solution.entries()) {
		state = playMove(state, parseMoveKey(key));
		if ((verdict(state) === 'won') !== (i === solution.length - 1)) return false;
	}
	return true;
}

type Resolved =
	| { id: number; solution: MoveKey[]; minMoves: number; moveLimit: number }
	| { id: number; reason: string };

function resolve(level: Level): Resolved {
	const start = parseFen(level.fen);
	const kinds = new Set(replay(level, level.solution).red.map((r) => r.kind));
	const freeByKind: RedFilter = (b, m, a) =>
		checkFree(b, m, a) && (level.kind === 'boss' || kinds.has(b.board[m.from]?.kind));
	try {
		const d = new Solver(level.goal, BUDGET, checkFree).distance(
			start,
			level.minMoves + EXTRA_DEPTH,
		);
		if (d === null)
			return { id: level.id, reason: `no check-free win within ${level.minMoves + EXTRA_DEPTH}` };
		const byKind = new Solver(level.goal, BUDGET, freeByKind);
		if (!byKind.wins(start, d))
			return {
				id: level.id,
				reason: `check-free win in ${d} needs a piece other than ${[...kinds]}`,
			};
		const solution = byKind.line(start, d);
		const next = { ...level, solution, minMoves: d };
		if (solution.length !== 2 * d - 1 || !playsAsWon(next, solution))
			throw new Error(`level ${level.id}: the check-free line does not play as a win`);
		if (replay(level, solution).red.some((r) => r.check))
			throw new Error(`level ${level.id}: the check-free line gives check`);
		return { id: level.id, solution, minMoves: d, moveLimit: d + slackOf(level) };
	} catch (err) {
		if (err instanceof BudgetExceeded) return { id: level.id, reason: `budget of ${BUDGET} nodes` };
		throw err;
	}
}

const blackChecksAfter = (pos: Position): boolean =>
	legalMoves(pos).some((m) => inCheck(applyMove(pos, m).position, 'red'));

/**
 * True when some red play lets black check within `redMoves` red moves (black does not reply to the
 * last one); the goal is ignored, so a won round counts too. Null past the budget.
 */
function blackCanCheck(start: Position, redMoves: number): boolean | null {
	const seen = new Map<string, number>();
	let nodes = 0;
	const visit = (pos: Position, left: number): boolean => {
		if (left === 0) return false;
		const key = pos.board.map((p) => (p ? p.side[0] + p.kind : '')).join(',');
		if ((seen.get(key) ?? 0) >= left) return false;
		seen.set(key, left);
		if (++nodes > REACH_BUDGET) throw new BudgetExceeded();
		if (left === 1) return false;
		for (const red of legalMoves(pos)) {
			const after = applyMove(pos, red).position;
			const replies = legalMoves(after).map((m) => applyMove(after, m).position);
			if (replies.some((p) => inCheck(p, 'red'))) return true;
			if (replies.some((p) => visit(p, left - 1))) return true;
		}
		return false;
	};
	try {
		return visit(start, redMoves);
	} catch (err) {
		if (err instanceof BudgetExceeded) return null;
		throw err;
	}
}

/** True when the game's own bot answers some red first move with a check. */
function botChecksAfterFirstMove(level: Level): boolean {
	const start = parseFen(level.fen);
	return legalMoves(start).some((m) => {
		const after = applyMove(start, m).position;
		if (legalMoves(after).length === 0) return false;
		const history = [moveKey(m)];
		const reply = chooseMoveSync({ ...level, solution: [] }, after, history, {
			seed: level.id + history.length,
		});
		return inCheck(applyMove(after, reply).position, 'red');
	});
}

function writeSaga(changes: readonly Extract<Resolved, { solution: MoveKey[] }>[]): void {
	let text = readFileSync(SAGA_FILE, 'utf8');
	for (const c of changes) {
		const at = text.indexOf(`\t\tid: ${c.id},\n`);
		const end = text.indexOf('\n\t},', at);
		if (at < 0 || end < 0) throw new Error(`level ${c.id} not found in saga.ts`);
		const block = text
			.slice(at, end)
			.replace(/moveLimit: \d+,/, `moveLimit: ${c.moveLimit},`)
			.replace(/minMoves: \d+,/, `minMoves: ${c.minMoves},`)
			.replace(
				/solution: \[[^\]]*\],/,
				`solution: [${c.solution.map((k) => `'${k}'`).join(', ')}],`,
			);
		text = text.slice(0, at) + block + text.slice(end);
	}
	writeFileSync(SAGA_FILE, text);
}

const early = sagaLevels.filter((l) => l.id < TAUGHT_AT);
const listed = early.filter((l) => replay(l, l.solution).red.some((r) => r.check));
console.log(
	`levels below ${TAUGHT_AT} whose solution has a red check: ${listed.map((l) => l.id).join(' ')}`,
);

const results = listed.map(resolve);
const changed: Extract<Resolved, { solution: MoveKey[] }>[] = [];
for (const r of results) {
	const old = listed.find((l) => l.id === r.id) as Level;
	if ('reason' in r) console.log(`level ${r.id}: unchanged, ${r.reason}`);
	else {
		changed.push(r);
		console.log(
			`level ${r.id}: minMoves ${old.minMoves} -> ${r.minMoves}, moveLimit ${old.moveLimit} -> ${r.moveLimit}, ${old.solution.join(' ')} -> ${r.solution.join(' ')}`,
		);
	}
}
if (process.argv.includes('--write')) writeSaga(changed);

const final = early.map((l) => {
	const c = changed.find((r) => r.id === l.id);
	return c ? { ...l, ...c } : l;
});
const ids = (pick: (l: Level) => boolean) => final.filter(pick).map((l) => l.id);
console.log(
	`black checks on the stored defence: ${ids((l) => replay(l, l.solution).black.some((b) => b.check)).join(' ') || 'none'}`,
);
const checkAfterOne = (l: Level): boolean => {
	const start = parseFen(l.fen);
	return legalMoves(start).some((m) => blackChecksAfter(applyMove(start, m).position));
};
console.log(`black can check after one red move: ${ids(checkAfterOne).join(' ')}`);
console.log(`the bot checks after one red move: ${ids(botChecksAfterFirstMove).join(' ')}`);
const reach = final.map((l) => ({ id: l.id, can: blackCanCheck(parseFen(l.fen), l.moveLimit) }));
console.log(
	`black can check within the move limit: ${reach
		.filter((r) => r.can)
		.map((r) => r.id)
		.join(' ')}`,
);
console.log(
	`unknown (budget of ${REACH_BUDGET} nodes): ${
		reach
			.filter((r) => r.can === null)
			.map((r) => r.id)
			.join(' ') || 'none'
	}`,
);
