import type { Level, RuleId } from '../../src/game/config/index.ts';
import {
	applyMove,
	fileOf,
	inCheck,
	type Kind,
	outcome,
	type Position,
	parseFen,
	parseMoveKey,
	rankOf,
	type Square,
	square,
} from '../../src/game/logic/xiangqi/index.ts';
import type { MateEnd } from './build.ts';
import { solutionChecks } from './early.ts';
import type { Ply } from './geometry.ts';
import type { Rule } from './hidden-rules.ts';
import { MIDDLE_SHOWN } from './middle-shown.ts';
import { blackFacing, MATE_PROOFS } from './proofs-mate.ts';

/** What one level's stored line and fastest play hold, for the rule predicates. */
export interface Showing {
	level: Level;
	plies: readonly Ply[];
	/** The refusals the fastest play meets, each true when the refused move aims at the goal (`metRules`). */
	met: () => ReadonlyMap<Rule, boolean>;
	/** Learn and familiar levels, and a review's count, need a refusal in its goal form. */
	tempting: boolean;
}

type Shown = (s: Showing) => boolean;

const moves =
	(kind: Kind): Shown =>
	({ plies }) =>
		plies.some((p) => p.piece.kind === kind);

const capturesWith =
	(kind: Kind): Shown =>
	({ plies }) =>
		plies.some((p) => p.piece.kind === kind && p.captured !== null);

const refused =
	(rule: Rule): Shown =>
	({ met, tempting }) => {
		const seen = met().get(rule);
		return seen !== undefined && (seen || !tempting);
	};

const soldierSteps =
	(sideways: boolean): Shown =>
	({ plies }) =>
		plies.some(
			({ piece, move }) =>
				piece.kind === 'soldier' &&
				(sideways ? rankOf(move.to) === rankOf(move.from) : rankOf(move.to) < rankOf(move.from)),
		);

/** Every position of the stored line, the start first. */
export function positionsOf(level: Level): Position[] {
	const out = [parseFen(level.fen)];
	for (const key of level.solution)
		out.push(applyMove(out.at(-1) as Position, parseMoveKey(key)).position);
	return out;
}

const endsOn = (level: Level, result: MateEnd): boolean =>
	level.goal.type === 'mate' && outcome(positionsOf(level).at(-1) as Position) === result;

const mateShape =
	(shape: 'mate.doubleChariot' | 'mate.horseCannon' | 'mate.doubleCannon'): Shown =>
	({ level }) =>
		MATE_PROOFS[shape]?.(level) ?? false;

const MIDDLE_FILE = 4;
/** Red's middle Soldier at the start, and the points beside it where each Horse comes up to guard it. */
const MIDDLE_SOLDIER = square(MIDDLE_FILE, 6);
const HORSE_UP: readonly Square[] = [square(2, 7), square(6, 7)];
/** Each Chariot's corner, and the Horse's start point beside it that the Chariot takes once the Horse is out. */
const CHARIOT_OUT: ReadonlyMap<Square, Square> = new Map([
	[square(0, 9), square(1, 9)],
	[square(8, 9), square(7, 9)],
]);

/**
 * When a level shows each rule. "Line" is the stored solution; a refusal rule is shown when the fastest play meets
 * it, in its goal form (the refused move aims at the goal, `metRules`) where `tempting` asks for it.
 */
export const SHOWN: Readonly<Record<RuleId, Shown>> = {
	// The Chariot captures the way it moves, so a capture shows its move too.
	'chariot.move': moves('chariot'),
	'chariot.capture': capturesWith('chariot'),
	'chariot.block': refused('blocked'),
	'cannon.move': ({ plies }) => plies.some((p) => p.piece.kind === 'cannon' && p.captured === null),
	'cannon.screen': capturesWith('cannon'),
	'horse.move': moves('horse'),
	'horse.leg': refused('horseLeg'),
	'soldier.forward': soldierSteps(false),
	'soldier.sideways': soldierSteps(true),
	'soldier.noBack': refused('soldierBack'),
	'elephant.move': moves('elephant'),
	'elephant.eye': refused('elephantEye'),
	'elephant.river': refused('river'),
	'advisor.move': moves('advisor'),
	'general.move': moves('general'),
	// Black's General kept off a file is too faint for a learn or familiar row: there red's own move must be refused.
	'general.face': (s) =>
		refused('facing')(s) || refused('facing:general')(s) || (!s.tempting && blackFacing(s.level)),
	'check.give': ({ level }) => solutionChecks(level),
	'check.pin': ({ met }) => met().get('selfCheck') === true,
	'check.escape': ({ plies }) => plies.some((p) => inCheck(p.before, 'red')),
	'mate.one': ({ level }) => endsOn(level, 'checkmate'),
	'mate.noMoves': ({ level }) => endsOn(level, 'stalemate'),
	'mate.doubleChariot': mateShape('mate.doubleChariot'),
	'mate.horseCannon': mateShape('mate.horseCannon'),
	'mate.doubleCannon': mateShape('mate.doubleCannon'),
	'open.cannon': ({ plies }) =>
		plies.some(
			({ piece, move }) =>
				piece.kind === 'cannon' &&
				fileOf(move.to) === MIDDLE_FILE &&
				fileOf(move.from) !== MIDDLE_FILE,
		),
	// The Horse comes up beside the middle Soldier, or from there takes back on the Soldier's point.
	'open.horse': ({ plies }) =>
		plies.some(
			({ piece, move, captured }) =>
				piece.kind === 'horse' &&
				(HORSE_UP.includes(move.to) ||
					(HORSE_UP.includes(move.from) && captured !== null && move.to === MIDDLE_SOLDIER)),
		),
	'open.chariot': ({ plies }) =>
		plies.some(
			({ piece, move }) => piece.kind === 'chariot' && CHARIOT_OUT.get(move.from) === move.to,
		),
	'open.guard': ({ plies }) =>
		plies.some(
			({ piece, move, before }) =>
				(piece.kind === 'advisor' || piece.kind === 'elephant') &&
				fileOf(move.to) === MIDDLE_FILE &&
				inCheck(before, 'red'),
		),
	...MIDDLE_SHOWN,
};
