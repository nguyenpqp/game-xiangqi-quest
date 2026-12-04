import {
	type Goal,
	isIdea,
	isIdeaChapter,
	type Level,
	learnLevelOf,
	RULES,
	type RuleId,
	rowOf,
	taughtBy,
} from '../../src/game/config/index.ts';
import { inCheck, type Kind, type Square } from '../../src/game/logic/xiangqi/index.ts';
import { boardProblems } from './board-checks.ts';
import type { MateEnd } from './build.ts';
import { BOT_QUIET_UNTIL, botChecksAfterFirstMove, solutionChecks } from './early.ts';
import { type Ply, redPlies, retakable } from './geometry.ts';
import { earlyRules, metRules, type RedWalk, type Rule, redTurns } from './hidden-rules.ts';
import {
	blackLineProblems,
	blackWalkProblems,
	captureRowProblems,
	FIRST_RULE,
} from './line-checks.ts';
import { proofOf } from './proofs.ts';
import { recipeKeyOf } from './recipe.ts';
import { SHOWN, type Showing } from './rules-shown.ts';

const GOAL_RULE: Readonly<Partial<Record<Goal['type'], RuleId>>> = {
	check: 'check.give',
	mate: 'mate.one',
};

const teaches = (id: number, rule: RuleId): boolean => rowOf(id)?.rules.includes(rule) ?? false;

/**
 * A level that teaches getting out of check starts with red in check, and so does the learn or practice row of guarding
 * the middle file: there the check is the lesson. A review of it may start quiet and meet the check on the line.
 */
export const startsInCheck = (id: number): boolean => {
	const row = rowOf(id);
	const guards =
		(row?.role === 'learn' || row?.role === 'familiar') && row.rules[0] === 'open.guard';
	return teaches(id, 'check.escape') || guards;
};

/** The Middle game's rows before its check that takes win with no check, so no line shows that idea early. */
export const quietMiddle = (id: number): boolean =>
	rowOf(id)?.topic === 'middle' && id < learnLevelOf('mid.checkTake');

/** A level that teaches a win with no moves left ends on a stalemate; every other mate on a checkmate. */
export const mateEndOf = (id: number): MateEnd =>
	teaches(id, 'mate.noMoves') ? 'stalemate' : 'checkmate';

/** The kind of the first red piece that moves back onto a square it stood on earlier in the line, or null. */
function returnOf(plies: readonly Ply[]): Kind | null {
	const trails = new Map<Square, Square[]>();
	for (const { move, piece } of plies) {
		const trail = trails.get(move.from) ?? [move.from];
		if (trail.includes(move.to)) return piece.kind;
		trails.delete(move.from);
		trails.set(move.to, [...trail, move.to]);
	}
	return null;
}

/** Black can take the piece that made the line's last capture: the capture won no free piece. */
function retaken(plies: readonly Ply[]): boolean {
	const last = plies.at(-1);
	return !!last?.captured && retakable(last);
}

/**
 * Each way `level` falls short of its curriculum row, cheapest check first: a piece kind, a goal or a bot check
 * before its rule is taught, a start board kind or a bot its row does not allow, the theme's own proof, below the boss a red piece that retraces its steps,
 * a rule its stored line shows before it is taught, a capture before its capture row, black doing what the
 * player has not learned on the line, a rule of the row it does not show, a review that shows fewer than 2 rules
 * in goal form, black doing it on the fastest play, a hidden rule its fastest play meets before it is taught.
 * An endless level has no row and falls short of nothing.
 */
export function* rowProblems(level: Level): Generator<string> {
	const row = rowOf(level.id);
	if (!row) return;
	const taught = taughtBy(level.id);
	const plies = redPlies(level);
	for (const kind of new Set(plies.map((p) => p.piece.kind))) {
		const rule = FIRST_RULE[kind];
		if (!taught.has(rule)) yield `red moves a ${kind} before ${rule} is taught`;
	}
	const goalRule = GOAL_RULE[level.goal.type];
	if (goalRule && !taught.has(goalRule))
		yield `the ${level.goal.type} goal comes before ${goalRule} is taught`;
	yield* boardProblems(level, row);
	// A play-out has no stored line: the endgame generator proves it, and a full game is its row's start.
	if (row.play) return;
	const proof = proofOf(row);
	if (proof && !proof(level)) yield `the position does not show ${recipeKeyOf(row)}`;
	const quiet = level.id < BOT_QUIET_UNTIL;
	const botCheck = 'the bot checks red before check.escape is taught';
	// The stored line and the replies to every red first move: cheap, so before the rules.
	const checkedEarly =
		quiet && (plies.some((p) => inCheck(p.before, 'red')) || botChecksAfterFirstMove(level));
	if (checkedEarly) yield botCheck;
	const back = row.role !== 'boss' && returnOf(plies);
	if (back) yield `red's ${back} goes back to a square it left`;
	// What the stored line shows by its moves alone. The walk below finds the refusal rules, and a black
	// General kept off a file is not gated (SPEC D8).
	const byLine: Showing = { level, plies, met: () => new Map(), tempting: false };
	for (const { id } of RULES)
		if (!taught.has(id) && id !== 'general.face' && !isIdea(id) && SHOWN[id](byLine))
			yield `it shows ${id} before it is taught`;
	yield* captureRowProblems(row, plies);
	if (quietMiddle(level.id) && solutionChecks(level))
		yield 'its line gives check before mid.checkTake is taught';
	// A sparse board may trade a piece on purpose; on a full board a traded capture teaches nothing, unless the
	// trade is the lesson.
	const trades = row.rules.includes('mid.value');
	if (isIdeaChapter(row.topic) && !trades && level.goal.type === 'capture' && retaken(plies))
		yield 'black takes back the piece that made the capture';
	yield* blackLineProblems(level);
	let walk: RedWalk | undefined;
	const walkOf = () => {
		walk ??= redTurns(level);
		return walk;
	};
	const turnsOf = () => walkOf().turns;
	let met: ReadonlyMap<Rule, boolean> | undefined;
	const showing: Showing = {
		level,
		plies,
		met: () => {
			met ??= metRules(level, turnsOf());
			return met;
		},
		tempting: row.role === 'learn' || row.role === 'familiar',
	};
	for (const rule of row.rules) if (!SHOWN[rule](showing)) yield `it does not show ${rule}`;
	if (row.role === 'review') {
		const goalForm = { ...showing, tempting: true };
		const shown = row.rules.filter((rule) => SHOWN[rule](goalForm)).length;
		if (shown < 2) yield `the review shows ${shown} of its rules in goal form, not 2`;
	}
	// Every bot reply on red's fastest play, from the walk that earlyRules needs too.
	if (quiet && !checkedEarly && turnsOf().some((s) => inCheck(s.position, 'red'))) yield botCheck;
	yield* blackWalkProblems(level, walkOf);
	for (const [rule, gate] of earlyRules(level, showing.met))
		yield `its fastest play meets the ${rule} rule before ${gate} is taught at L${learnLevelOf(gate)}`;
}

/** True when `level` falls short of its row in no way. */
export const fitsRow = (level: Level): boolean => rowProblems(level).next().done === true;
