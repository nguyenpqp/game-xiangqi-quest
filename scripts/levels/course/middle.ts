import type { Goal } from '../../../src/game/config/index.ts';
import {
	applyMove,
	inCheck,
	type Kind,
	legalMoves,
	type Position,
	square,
} from '../../../src/game/logic/xiangqi/index.ts';
import { type Placement, rect } from '../board.ts';
import type { ReplyRank } from '../cast.ts';
import { horseFrom } from '../drills.ts';
import { opensCheck } from '../geometry.ts';
import { type Course, type Lessoned, piece, type Start } from '../recipe.ts';
import type { Rng } from '../rng.ts';
import { FIELD, type Motif, middle } from './middle-board.ts';

/** The rows of the board between the two armies' back ranks, where the play is. */
const CENTRE = rect(0, 8, 2, 7);
/** A Horse or a Cannon: black's piece to take, or red's piece that takes. */
const MINOR: readonly Kind[] = ['horse', 'cannon'];

const prey = (rng: Rng, kinds: readonly Kind[] = MINOR): Placement =>
	piece('black', rng.pick(kinds), CENTRE);

/** A loose black piece to take, alone. */
const loose = (rng: Rng): Motif => ({ pieces: [prey(rng)], target: 0 });

/** A black Chariot to take, and a red Horse a jump away from it. */
function chariotForHorse(rng: Rng): Motif {
	const at = rng.pick(CENTRE);
	return {
		pieces: [piece('black', 'chariot', [at]), piece('red', 'horse', horseFrom(at))],
		target: 0,
	};
}

/** A red Chariot on the black General's file, a red Horse or Cannon in front of it on the way. */
function openFile(rng: Rng, withPrey: boolean): Motif {
	const row = 4 + rng.int(4);
	const line = [
		piece('red', 'chariot', [square(4, row + 1 + rng.int(8 - row))]),
		piece('red', rng.pick(MINOR), [square(4, 2 + rng.int(row - 1))]),
	];
	return withPrey ? { pieces: [prey(rng), ...line], target: 0 } : { pieces: line };
}

/** Red can take a black piece now that black takes back: the bait the loose piece hides among. */
const baited = ({ position, goal }: Start): boolean =>
	legalMoves(position).some(
		(m) =>
			!!position.board[m.to] &&
			(goal.type !== 'capture' || m.to !== goal.square) &&
			legalMoves(applyMove(position, m).position).some((r) => r.to === m.to),
	);

/** Red has a check, and every check opens a line: none comes from the piece that moves. */
const onlyOpened = ({ position }: Start): boolean => {
	const checks = legalMoves(position)
		.map((m) => ({ m, after: applyMove(position, m).position }))
		.filter(({ after }) => inCheck(after, 'black'));
	return checks.length > 0 && checks.every(({ m, after }) => opensCheck(after, m.to));
};

const ACTIVE_RANK: Readonly<Partial<Record<Kind, number>>> = {
	chariot: 0,
	horse: 0,
	cannon: 0,
	soldier: 1,
	advisor: 2,
	elephant: 2,
};

/** A stored reply that resists as long as another moves a Chariot, Horse or Cannon first, a General step last. */
export const middleReply: ReplyRank = (pos: Position, move) =>
	ACTIVE_RANK[pos.board[move.from]?.kind as Kind] ?? 3;

const board = (
	goal: Goal['type'],
	motif: (rng: Rng) => Motif,
	more: Partial<Lessoned> = {},
): Lessoned => ({ kind: 'puzzle', goal, layout: middle(motif), budget: 400_000, ...more });

/** An opened line with check, then a capture by the piece that opened it. */
const OPEN_AND_TAKE = board('capture', (rng) => openFile(rng, true));
const UPPER = rect(0, 8, 0, 4);

/** The middle-game ideas, each on a board with 22 to 26 pieces, both armies out. */
export const MIDDLE: Course = {
	'learn:mid.loose': board('capture', loose),
	'familiar:mid.loose': board('capture', loose, { accept: baited }),
	'learn:mid.value': board('capture', chariotForHorse, { mover: 'horse' }),
	'familiar:mid.value': board('capture', (rng) => ({
		pieces: [prey(rng, ['chariot']), piece('red', rng.pick(MINOR), FIELD.red)],
		target: 0,
	})),
	'learn:mid.checkTake': board('capture', loose, { mover: 'chariot' }),
	'familiar:mid.checkTake': board('capture', loose, { mover: 'horse' }),
	'learn:mid.discover': board('check', (rng) => openFile(rng, false), { accept: onlyOpened }),
	'familiar:mid.discover': OPEN_AND_TAKE,
	'mid.review': OPEN_AND_TAKE,
	'boss:middle': board(
		'mate',
		() => ({
			pieces: [piece('red', 'chariot', UPPER), piece('red', 'chariot', UPPER)],
		}),
		{ kind: 'boss', budget: 2_000_000 },
	),
};
