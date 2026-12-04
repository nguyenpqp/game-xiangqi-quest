import {
	type BoosterId,
	blackKindsAt,
	boosterLessonAt,
	CHAPTERS,
	CURRICULUM,
	type Goal,
	kindsOn,
	type Level,
	type LevelRow,
	movesRange,
	PICTURE_STAGE,
	type PieceStage,
	pieceStage,
	type RuleId,
	redKindsAt,
	repeatRules,
	rowOf,
	SAGA_SIZE,
	type Topic,
	twinAt,
	versusBot,
	WELCOME_LEVEL,
} from '../../src/game/config/index.ts';
import type { kindsAt } from '../../src/game/config/kinds-at.ts';
import { parseFen } from '../../src/game/logic/xiangqi/index.ts';
import { blackStartOf } from './board.ts';
import { squaresOf } from './geometry.ts';

export type BoardGates = Pick<ReturnType<typeof kindsAt>, 'redKindsAt' | 'blackKindsAt' | 'twinAt'>;

const GATES: BoardGates = { redKindsAt, blackKindsAt, twinAt };

/** The bot a row's level plays: a play-out's Strength or Rung, else the row's style, `line` when it names none. */
const rowBot = (row: LevelRow): Level['bot'] => {
	if (row.play) return row.play.kind === 'endgame' ? row.play.strength : row.play.rung;
	return row.bot ?? 'line';
};

/**
 * What the start board holds that its row does not allow: a red kind whose chapter has not opened, a black kind
 * not yet met, a meet row without its kind, a twin row that does not hold 1 black piece of its kind, on a start
 * point. Then a bot or a round kind that is not the row's.
 */
export function* boardProblems(
	level: Level,
	row: LevelRow,
	gates: BoardGates = GATES,
): Generator<string> {
	const { board } = parseFen(level.fen);
	const pieces = board.flatMap((p) => (p ? [p] : []));
	const kinds = (side: 'red' | 'black') =>
		new Set(pieces.filter((p) => p.side === side).map((p) => p.kind));
	const red = gates.redKindsAt(level.id);
	for (const kind of kinds('red'))
		if (!red.has(kind)) yield `a red ${kind} stands on the board before its chapter`;
	const black = gates.blackKindsAt(level.id);
	for (const kind of kinds('black'))
		if (!black.has(kind)) yield `a black ${kind} stands on the board before the player meets it`;
	if (row.role === 'familiar' && row.meets && !kindsOn(level).has(row.meets))
		yield `its meet row holds no ${row.meets}`;
	const twin = gates.twinAt(level.id);
	if (twin) {
		const [at, ...more] = squaresOf(board, 'black', twin);
		if (at === undefined || more.length > 0 || !blackStartOf(twin).includes(at))
			yield `its twin row does not hold 1 black ${twin}, on a start point`;
	}
	const bot = rowBot(row);
	if (level.bot !== bot) yield `its bot plays ${level.bot}, its row ${bot}`;
	if (row.play && level.kind !== row.play.kind)
		yield `its round is ${level.kind}, its row's ${row.play.kind}`;
}

/** The rule each goal type comes with: on that rule's learn row the goal's first use is no thing of its own. */
const GOAL_COMES_WITH: Readonly<Partial<Record<Goal['type'], RuleId>>> = {
	reach: 'chariot.move',
	capture: 'chariot.capture',
	check: 'check.give',
	mate: 'mate.one',
};

/** Every booster: the record makes a new `BoosterId` fail typecheck here until the ledger counts it. */
const BOOSTERS = Object.keys({ hint: 0, undo: 0, scan: 0 } satisfies Record<
	BoosterId,
	0
>) as BoosterId[];

/** The first saga level whose pieces show a smaller picture: it shows the Pictures card. */
const PICTURES_AT = Array.from({ length: SAGA_SIZE }, (_, i) => i + 1).find(
	(id) => pieceStage(id) !== PICTURE_STAGE,
);

/**
 * The new things each saga level of `levels` brings, in bank order after the welcome: its learn rule, each kind
 * first seen on its board but the one it teaches, a booster lesson, the Pictures card, the step to the character
 * alone, a goal type's or a bot style's first use, a round kind's first use (an endgame, a full game), the repeat
 * rules. `line` is no style of its own, and a Strength or a Rung is a number on one bot, not a style. A smaller
 * picture is nothing new.
 */
export function ledger(
	levels: readonly Level[],
	stageOf: (id: number) => PieceStage = pieceStage,
): Map<number, string[]> {
	const seen = new Set<string>([
		...[...kindsOn(WELCOME_LEVEL)].map((kind) => `kind ${kind}`),
		`goal ${WELCOME_LEVEL.goal.type}`,
		'bot line',
	]);
	const firstUse = (thing: string): boolean => {
		if (seen.has(thing)) return false;
		seen.add(thing);
		return true;
	};
	const out = new Map<number, string[]>();
	for (const level of levels) {
		const row = rowOf(level.id);
		if (!row) continue;
		const things: string[] = [];
		let learnt: RuleId | undefined;
		if (row.role === 'learn') {
			things.push(`the rule ${row.rules[0]}${row.shows ? ' capture' : ''}`);
			if (!row.shows) learnt = row.rules[0];
		}
		for (const kind of kindsOn(level))
			if (firstUse(`kind ${kind}`) && kind !== level.teach) things.push(`the ${kind}`);
		for (const booster of BOOSTERS)
			if (boosterLessonAt(booster) === level.id) things.push(`the ${booster} booster`);
		if (level.id === PICTURES_AT) things.push('the Pictures card');
		if (stageOf(level.id).iconShare === 0 && stageOf(level.id - 1).iconShare > 0)
			things.push('the character alone');
		const goal = level.goal.type;
		if (firstUse(`goal ${goal}`) && !(learnt && GOAL_COMES_WITH[goal] === learnt))
			things.push(`the ${goal} goal`);
		if (versusBot(level) !== null) {
			if (firstUse(`round ${level.kind}`)) things.push(`the ${level.kind} round`);
		} else if (firstUse(`bot ${level.bot}`)) things.push(`the ${level.bot} bot`);
		if (repeatRules(level) && firstUse('repeat')) things.push('the repeat rules');
		out.set(level.id, things);
	}
	return out;
}

export interface BankProblem {
	readonly id: number;
	readonly problem: string;
}

/** A level that brings more than one new thing; a goal type, bot style or round kind first used on a review or boss row. */
export function* ledgerProblems(levels: readonly Level[]): Generator<BankProblem> {
	for (const [id, things] of ledger(levels)) {
		if (things.length > 1)
			yield { id, problem: `it brings ${things.length} new things: ${things.join(', ')}` };
		const role = rowOf(id)?.role;
		if (role === 'review' || role === 'boss')
			for (const thing of things.filter((t) => / (goal|bot|round)$/.test(t)))
				yield { id, problem: `a ${role} row is the first use of ${thing}` };
	}
}

/** The most red moves a chapter's rows below the boss may need, and its boss's `[fewest, most]`. */
export interface MoveCaps {
	readonly rows: number;
	readonly boss: readonly [number, number];
}

/** Each chapter's caps as the table sets them: its boss row's range, and the most moves a row below it accepts. */
const TABLE_CAPS = Object.fromEntries(
	CHAPTERS.map(({ topic, first, last }) => {
		const rows = CURRICULUM.slice(first - 1, last - 1).map((r) => movesRange(r)[1]);
		return [topic, { rows: Math.max(...rows), boss: movesRange(rowOf(last) as LevelRow) }];
	}),
) as Readonly<Record<Topic, MoveCaps>>;

/** A boss whose fewest moves fall outside its chapter's boss range; a row below it that needs more than the cap. */
export function* chapterMoveProblems(
	levels: readonly Level[],
	caps: Readonly<Record<Topic, MoveCaps>> = TABLE_CAPS,
): Generator<BankProblem> {
	for (const { id, minMoves } of levels) {
		const row = rowOf(id);
		if (!row) continue;
		const { rows, boss } = caps[row.topic];
		if (row.role === 'boss' && (minMoves < boss[0] || minMoves > boss[1]))
			yield {
				id,
				problem: `the boss needs ${minMoves} moves, its chapter's bosses ${boss[0]} to ${boss[1]}`,
			};
		if (row.role !== 'boss' && minMoves > rows)
			yield { id, problem: `it needs ${minMoves} moves, its chapter's rows at most ${rows}` };
	}
}
