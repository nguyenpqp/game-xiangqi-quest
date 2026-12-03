import type { Level, RuleId } from '../../src/game/config/index.ts';
import {
	applyMove,
	inCheck,
	type Kind,
	outcome,
	type Position,
	parseFen,
	parseMoveKey,
	rankOf,
	safetyRefusals,
} from '../../src/game/logic/xiangqi/index.ts';
import type { MateEnd } from './build.ts';
import { solutionChecks } from './early.ts';
import type { Ply } from './geometry.ts';
import type { Rule } from './hidden-rules.ts';
import { MATE_PROOFS } from './proofs-mate.ts';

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

/** A black move on the line is refused because the Generals would face each other. */
const blackFacing = (level: Level): boolean =>
	positionsOf(level).some(
		(pos) => pos.turn === 'black' && safetyRefusals(pos).some((r) => r.why === 'facing'),
	);

const endsOn = (level: Level, result: MateEnd): boolean =>
	level.goal.type === 'mate' && outcome(positionsOf(level).at(-1) as Position) === result;

const mateShape =
	(shape: 'mate.doubleChariot' | 'mate.horseCannon' | 'mate.doubleCannon'): Shown =>
	({ level }) =>
		MATE_PROOFS[shape]?.(level) ?? false;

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
};
