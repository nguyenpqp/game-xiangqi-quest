import {
	applyMove,
	fileOf,
	type Kind,
	type MoveKey,
	moveKey,
	parseFen,
	parseMoveKey,
	rankOf,
	type Square,
	START_FEN,
	square,
} from '../../../src/game/logic/xiangqi/index.ts';
import type { Placement } from '../board.ts';
import type { ReplyRank } from '../cast.ts';
import { type Course, type Lessoned, piece } from '../recipe.ts';

/** A board some moves into a real game: the moves from the start, red first, and the goal's point. */
interface Opening {
	readonly line: readonly MoveKey[];
	readonly aim: Square;
}

const mirrorSquare = (sq: Square): Square => square(8 - fileOf(sq), rankOf(sq));

/** The opening `line` then `aim`, both given in ICCS names: "h2e2 h7e7", "g2". */
function at(line: string, aim: string): Opening {
	const keys = line.split(' ').filter(Boolean);
	if (keys.length % 2) throw new Error(`opening line "${line}" leaves black to move`);
	return { line: keys, aim: parseMoveKey(`${aim}${aim}`).to };
}

/** The board after `line`, each piece held to its one point, with the goal's point marked. */
function layoutOf({ line, aim }: Opening) {
	let position = parseFen(START_FEN);
	for (const key of line) position = applyMove(position, parseMoveKey(key)).position;
	const pieces: Placement[] = [];
	let target = -1;
	position.board.forEach((p, sq) => {
		if (!p) return;
		if (sq === aim) target = pieces.length;
		pieces.push(piece(p.side, p.kind, [sq]));
	});
	return { pieces, ...(target >= 0 ? { target } : { star: [aim] }) };
}

/** A recipe on one opening board or its mirror image, left for right. */
function opening(goal: 'capture' | 'reach', ...boards: Opening[]): Lessoned {
	const both = boards.flatMap((b) => [
		b,
		{
			line: b.line.map((key) => {
				const m = parseMoveKey(key);
				return moveKey({ from: mirrorSquare(m.from), to: mirrorSquare(m.to) });
			}),
			aim: mirrorSquare(b.aim),
		},
	]);
	const layouts = both.map(layoutOf);
	return { kind: 'puzzle', goal, layout: (rng) => rng.pick(layouts), budget: 400_000 };
}

/** Black's development moves of a real game, most usual first: a Horse out, a Cannon to the middle, a Soldier up. */
const DEVELOPING: readonly (readonly [MoveKey, Kind])[] = [
	['h9g7', 'horse'],
	['b9c7', 'horse'],
	['h7e7', 'cannon'],
	['b7e7', 'cannon'],
	['g6g5', 'soldier'],
	['c6c5', 'soldier'],
];

/** A stored reply that resists as long as another is a development move first, any move next, a General step last. */
export const openingReply: ReplyRank = (pos, move) => {
	const kind = pos.board[move.from]?.kind;
	const key = moveKey(move);
	const usual = DEVELOPING.findIndex(([k, mover]) => k === key && mover === kind);
	if (usual >= 0) return usual;
	return DEVELOPING.length + (kind === 'general' ? 1 : 0);
};

/** The opening ideas, each on boards a few moves from the start. Red to move after each line. */
export const OPENING: Course = {
	// The standard start: a Cannon to the middle file.
	'learn:open.cannon': opening('reach', at('', 'e2')),
	// Black pushed its middle Soldier out of reach of every guard.
	'familiar:open.cannon': opening('capture', at('g3g4 e6e5', 'e5')),
	// Black's Cannon aims at red's middle Soldier: a Horse comes up beside it.
	'learn:open.horse': opening('reach', at('h2e2 h7e7', 'g2')),
	// Black's Cannon took the guarded Soldier; the Horse takes back.
	'familiar:open.horse': opening('capture', at('h0g2 h7e7 c3c4 e7e3', 'e3')),
	// The Horse left its corner file open for the Chariot.
	'learn:open.chariot': opening('reach', at('h2e2 h9g7 h0g2 i9h9', 'h0')),
	// Black's Cannon stepped between its Soldiers: on the open file it has nowhere to go.
	'familiar:open.chariot': opening('capture', at('h2e2 h9g7 h0g2 h7h6', 'h6')),
	// Red's middle Soldier is gone, and black's central Cannon checks.
	'learn:open.guard': opening('reach', at('e3e4 h7e7 e4e5 e6e5', 'e1')),
	// The Elephant blocks, and its move opens the way for the Horse.
	'familiar:open.guard': opening('reach', at('e3e4 b7e7 e4e5 e6e5', 'd1')),
	// The Cannon between its Soldiers again; black's central Cannon checks back, and red guards before it takes.
	'open.review': opening('capture', at('h2e2 b7e7 h0g2 h7h3', 'h3')),
	// Black's Cannon raided deep down a file the Chariot can open.
	'boss:opening': {
		...opening('capture', at('h2e2 b7b3 b0c2 c9e7', 'b3')),
		kind: 'boss',
	},
};
