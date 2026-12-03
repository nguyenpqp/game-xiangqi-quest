import { sagaLevels, type Topic } from '../../src/game/config/index.ts';
import { chapterMoveProblems, ledgerProblems, type MoveCaps } from './board-checks.ts';
import { rowProblems } from './row-checks.ts';

const PIECE_CAPS: MoveCaps = { rows: 3, boss: [4, 5] };

/** The plan's move caps per chapter, until the table carries them (I1). */
const CAPS: Readonly<Record<Topic, MoveCaps>> = {
	chariot: PIECE_CAPS,
	soldier: PIECE_CAPS,
	cannon: PIECE_CAPS,
	horse: PIECE_CAPS,
	elephant: PIECE_CAPS,
	advisor: PIECE_CAPS,
	general: PIECE_CAPS,
	check: PIECE_CAPS,
	mate1: { rows: 2, boss: [2, 2] },
	mate23: { rows: 3, boss: [3, 3] },
};

/**
 * Each row check's hits on the saga bank, then every problem by level. `line`: the stored line; `walk`: the bot's
 * replies on red's fastest play.
 * Run: node --import ./scripts/levels/hooks.ts scripts/levels/rules-audit.ts
 */
const CHECKS: readonly [string, RegExp][] = [
	['a row rule not shown (R1 goal form)', /^it does not show /],
	['review: fewer than 2 rules in goal form (R7)', /^the review shows /],
	['line: black reply captures', /^black's stored reply takes /],
	['line: red first capture punished by a still kind', /^after red's first capture/],
	['line: untaught black capture', /may not move yet can take/],
	['line: free capture ignored', /red just moved and the stored reply does not/],
	['walk: black pinned by facing (R6)', /^on red's fastest play, a black/],
	['line: black pinned by facing (R6)', /only the facing rule stops/],
	['walk: red General capture refused by facing (R6)', /the facing rule refuses it/],
	['line: black kind moves before it may', /^black's stored line moves /],
	['walk: black kind moves before it may', /^the bot moves /],
	['black General captures early', /General captures before/],
	['line: held black kind on red half', /starts on red's half/],
	['capture rows', /capture row|move row/],
	['hidden rule met before taught', /^its fastest play meets /],
	['board: red kind before its chapter (R5)', /^a red \w+ stands on the board/],
	['board: black kind not yet met (R3)', /^a black \w+ stands on the board/],
	['row: meet card kind missing (R3)', /^its meet row holds no /],
	['row: bot not its row (R3)', /^its bot plays /],
	['bank: more than 1 new thing (R3)', /^it brings \d+ new things/],
	['bank: first use on a review or boss (R3)', /row is the first use of /],
	['bank: moves outside the chapter caps (R4)', /its chapter's (rows|bosses)/],
];

const started = performance.now();
const byLevel = sagaLevels.map((level) => ({ id: level.id, problems: [...rowProblems(level)] }));
for (const { id, problem } of [
	...ledgerProblems(sagaLevels),
	...chapterMoveProblems(sagaLevels, CAPS),
])
	byLevel[id - 1]?.problems.push(problem);
const seconds = ((performance.now() - started) / 1000).toFixed(2);

const hits = new Map<string, Set<number>>(
	[...CHECKS, ['other']].map(([name]) => [name, new Set()]),
);
for (const { id, problems } of byLevel)
	for (const p of problems) hits.get(CHECKS.find(([, r]) => r.test(p))?.[0] ?? 'other')?.add(id);
for (const [name, ids] of hits)
	console.log(`${name}: ${[...ids].map((id) => `L${id}`).join(' ') || 'none'}`);
for (const { id, problems } of byLevel) for (const p of problems) console.log(`L${id}: ${p}`);
console.log(`${sagaLevels.length} levels checked in ${seconds} s`);
