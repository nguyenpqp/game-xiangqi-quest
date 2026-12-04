import {
	blackKindsAt,
	blackMovesAt,
	captureLevelOf,
	type Level,
	type LevelRow,
	learnLevelOf,
	type RuleId,
	rowOf,
} from '../../src/game/config/index.ts';
import type { kindsAt } from '../../src/game/config/kinds-at.ts';
import { showsDanger } from '../../src/game/logic/assist/index.ts';
import { playMove, startRound, verdict } from '../../src/game/logic/round-state/index.ts';
import {
	applyMove,
	fileOf,
	type Kind,
	legalMoves,
	type Move,
	moveKey,
	type Piece,
	type Position,
	parseMoveKey,
	rankOf,
	refusalOf,
	safetyRefusals,
} from '../../src/game/logic/xiangqi/index.ts';
import { ownHalf } from '../../src/game/logic/xiangqi/targets.ts';
import { TAUGHT_AT } from './early.ts';
import { generalOf, type Ply, squaresOf } from './geometry.ts';
import type { RedWalk } from './hidden-rules.ts';
import { positionsOf } from './rules-shown.ts';

/** The rule that first shows red moving a piece of each kind. */
export const FIRST_RULE: Readonly<Record<Kind, RuleId>> = {
	chariot: 'chariot.move',
	cannon: 'cannon.move',
	horse: 'horse.move',
	soldier: 'soldier.forward',
	elephant: 'elephant.move',
	advisor: 'advisor.move',
	general: 'general.move',
};

export type Gates = Pick<
	ReturnType<typeof kindsAt>,
	'captureLevelOf' | 'blackMovesAt' | 'blackKindsAt'
>;

const GATES: Gates = { captureLevelOf, blackMovesAt, blackKindsAt };

/**
 * A capture by a kind before the row that teaches it; a move row (the kind's first rule, no `shows`) of a kind
 * with a capture row that has no quiet move by it or has a capture by it; a `shows: 'capture'` row with no
 * capture by its kind.
 */
export function* captureRowProblems(
	row: LevelRow,
	plies: readonly Ply[],
	gates: Pick<Gates, 'captureLevelOf'> = GATES,
): Generator<string> {
	for (const kind of new Set(plies.filter((p) => p.captured).map((p) => p.piece.kind))) {
		const at = gates.captureLevelOf(kind);
		if (at !== undefined && row.id < at)
			yield `red's ${kind} captures before its capture row L${at}`;
	}
	if (row.role !== 'learn' && row.role !== 'familiar') return;
	const kind = row.topic as Kind;
	const own = plies.filter((p) => p.piece.kind === kind);
	if (row.shows) {
		if (!own.some((p) => p.captured)) yield `its capture row has no ${kind} capture`;
	} else if (row.rules[0] === FIRST_RULE[kind] && gates.captureLevelOf(kind) !== undefined) {
		if (!own.some((p) => !p.captured)) yield `its move row has no quiet ${kind} move`;
		if (own.some((p) => p.captured)) yield `red's ${kind} captures on its move row`;
	}
}

const kindAt = (pos: Position, sq: number): Kind => (pos.board[sq] as Piece).kind;

/** Black's captures of red pieces by a kind that may not move yet, as if black were to move. */
const stillTakes = (pos: Position, moving: ReadonlySet<Kind>): Move[] =>
	legalMoves({ ...pos, turn: 'black' }).filter(
		(m) => pos.board[m.to]?.side === 'red' && !moving.has(kindAt(pos, m.from)),
	);

const stillTake = (pos: Position, m: Move): string =>
	`a black ${kindAt(pos, m.from)} that may not move yet can take a red ${kindAt(pos, m.to)}`;

/** Black's pieces that attack a red piece and that only the facing rule stops, as if black were to move. */
const facingPinned = (pos: Position): Kind[] =>
	safetyRefusals({ ...pos, turn: 'black' })
		.filter(({ move, why }) => why === 'facing' && pos.board[move.to]?.side === 'red')
		.map(({ move }) => kindAt(pos, move.from));

/** Black can take on `to` and red cannot take back; `pos` has black to move. */
const takesFree = (pos: Position, to: number): boolean =>
	legalMoves(pos).some(
		(m) => m.to === to && !legalMoves(applyMove(pos, m).position).some((r) => r.to === to),
	);

/**
 * What black does on the stored line that the player has not learned (SPEC §4.3):
 * a kind that may not move yet moves, or starts on red's half while held early; below the Check chapter a black
 * reply captures, a still kind could capture on any position but the last or after a red first capture that
 * does not end the round, or black can take the piece red just moved and the reply does not (past the danger
 * marks, only when red cannot take back); before `general.face` a black piece attacks red only the facing rule
 * stops.
 */
export function* blackLineProblems(level: Level, gates: Gates = GATES): Generator<string> {
	const { id } = level;
	const moving = gates.blackMovesAt(id);
	const positions = positionsOf(level);
	const start = positions[0] as Position;
	const out = new Set<string>();
	const stillOnBoard = squaresOf(start.board, 'black').filter(
		(sq) => !moving.has(kindAt(start, sq)),
	);
	for (const sq of stillOnBoard)
		if (gates.blackKindsAt(id).has(kindAt(start, sq)) && !ownHalf('black', rankOf(sq)))
			out.add(`a black ${kindAt(start, sq)} that may not move yet starts on red's half`);
	const early = id < TAUGHT_AT;
	const middle = rowOf(id)?.topic === 'middle';
	const generalCapture = gates.captureLevelOf('general');
	for (const [i, key] of level.solution.entries()) {
		const pos = positions[i] as Position;
		const move = parseMoveKey(key);
		if (pos.turn === 'black') {
			const kind = kindAt(pos, move.from);
			const taken = pos.board[move.to];
			if (!moving.has(kind))
				out.add(`black's stored line moves its ${kind} before that kind may move`);
			// In the Middle game the lesson is the piece red wins, and a black capture would hide it.
			if (taken && (early || middle)) out.add(`black's stored reply takes a red ${taken.kind}`);
			if (taken && kind === 'general' && generalCapture !== undefined && id < generalCapture)
				out.add(`black's General captures before L${generalCapture}`);
			continue;
		}
		const reply = level.solution[i + 1];
		if (!early || reply === undefined || parseMoveKey(reply).to === move.to) continue;
		const after = positions[i + 1] as Position;
		const takes = showsDanger(level)
			? legalMoves({ ...after, turn: 'black' }).some((m) => m.to === move.to)
			: takesFree(after, move.to);
		if (takes)
			out.add(
				`black can take the ${kindAt(after, move.to)} red just moved and the stored reply does not`,
			);
	}
	if (early && stillOnBoard.length > 0) {
		for (const pos of positions.slice(0, -1))
			for (const m of stillTakes(pos, moving)) out.add(stillTake(pos, m));
		// A beginner's likely first try: a capture off the line that a still kind punishes.
		const round = startRound(level);
		for (const first of legalMoves(start).filter((m) => start.board[m.to])) {
			const after = applyMove(start, first).position;
			const punished = stillTakes(after, moving).filter((m) => m.to === first.to);
			// A capture that ends the round leaves black no reply.
			if (punished.length > 0 && verdict(playMove(round, first)) !== null) continue;
			for (const m of punished)
				out.add(`after red's first capture ${moveKey(first)}, ${stillTake(after, m)}`);
		}
	}
	if (id < learnLevelOf('general.face'))
		for (const pos of positions.slice(0, -1))
			for (const kind of facingPinned(pos))
				out.add(`a black ${kind} attacks red only the facing rule stops`);
	yield* out;
}

const KIND_COUNT = Object.keys(FIRST_RULE).length;

/**
 * The same rules on red's fastest play (`redTurns`, asked for only while a gate is open): the bot moves a kind
 * that may not move yet, or its General captures before its capture row; before `general.face` red's General is
 * refused a capture by the facing rule, or a black piece attacks red only the facing rule stops. Also the walk's
 * own problems: a bot reply can leave the proof only while a gate keeps black from a move.
 */
export function* blackWalkProblems(
	level: Level,
	redWalk: () => RedWalk,
	gates: Gates = GATES,
): Generator<string> {
	const { id } = level;
	const moving = gates.blackMovesAt(id);
	const generalCapture = gates.captureLevelOf('general');
	const generalEarly = generalCapture !== undefined && id < generalCapture;
	const facingEarly = id < learnLevelOf('general.face');
	if (moving.size === KIND_COUNT && !generalEarly && !facingEarly) return;
	const out = new Set<string>();
	const { turns, problems } = redWalk();
	for (const { position, lastMove, undo, history } of turns) {
		if (lastMove) {
			const kind = kindAt(position, lastMove.to);
			if (!moving.has(kind)) out.add(`the bot moves black's ${kind} before that kind may move`);
			const before = undo.at(-1)?.position;
			const redKey = history.at(-2);
			if (generalEarly && kind === 'general' && before && redKey) {
				const after = applyMove(before, parseMoveKey(redKey)).position;
				if (after.board[lastMove.to])
					out.add(`the bot's General captures before L${generalCapture}`);
			}
		}
		if (!facingEarly) continue;
		for (const kind of facingPinned(position))
			out.add(`on red's fastest play, a black ${kind} attacks red only the facing rule stops`);
		const general = generalOf(position.board, 'red');
		const besides = squaresOf(position.board, 'black').filter(
			(sq) => Math.abs(fileOf(sq) - fileOf(general)) + Math.abs(rankOf(sq) - rankOf(general)) === 1,
		);
		for (const to of besides)
			if (refusalOf(position, { from: general, to }) === 'facing')
				out.add(
					`red's General cannot take a black ${kindAt(position, to)}: the facing rule refuses it`,
				);
	}
	yield* out;
	yield* problems;
}
