import {
	applyMove,
	type Kind,
	type MoveKey,
	moveKey,
	parseFen,
	parseMoveKey,
	START_FEN,
} from '../../../src/game/logic/xiangqi/index.ts';
import type { ReplyRank } from '../cast.ts';
import type { Course } from '../recipe.ts';
import { type Board, fixedBoards } from './fixed-board.ts';

/** The board after `line`, moves from the standard start, red first, and the goal's `aim`, in ICCS names: "h2e2 h7e7", "g2". */
function at(line: string, aim: string): Board {
	const keys = line.split(' ').filter(Boolean);
	if (keys.length % 2) throw new Error(`opening line "${line}" leaves black to move`);
	let position = parseFen(START_FEN);
	for (const key of keys) position = applyMove(position, parseMoveKey(key)).position;
	return { position, aim: parseMoveKey(`${aim}${aim}`).to };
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
	'learn:open.cannon': fixedBoards('reach', at('', 'e2')),
	// Black pushed its middle Soldier out of reach of every guard.
	'familiar:open.cannon': fixedBoards('capture', at('g3g4 e6e5', 'e5')),
	// Black's Cannon aims at red's middle Soldier: a Horse comes up beside it.
	'learn:open.horse': fixedBoards('reach', at('h2e2 h7e7', 'g2')),
	// Black's Cannon took the guarded Soldier; the Horse takes back.
	'familiar:open.horse': fixedBoards('capture', at('h0g2 h7e7 c3c4 e7e3', 'e3')),
	// The Horse left its corner file open for the Chariot.
	'learn:open.chariot': fixedBoards('reach', at('h2e2 h9g7 h0g2 i9h9', 'h0')),
	// Black's Cannon stepped between its Soldiers: on the open file it has nowhere to go.
	'familiar:open.chariot': fixedBoards('capture', at('h2e2 h9g7 h0g2 h7h6', 'h6')),
	// Red's middle Soldier is gone, and black's central Cannon checks.
	'learn:open.guard': fixedBoards('reach', at('e3e4 h7e7 e4e5 e6e5', 'e1')),
	// The Elephant blocks, and its move opens the way for the Horse.
	'familiar:open.guard': fixedBoards('reach', at('e3e4 b7e7 e4e5 e6e5', 'd1')),
	// The Cannon between its Soldiers again; black's central Cannon checks back, and red guards before it takes.
	'open.review': fixedBoards('capture', at('h2e2 b7e7 h0g2 h7h3', 'h3')),
	// Black's Cannon raided deep down a file the Chariot can open.
	'boss:opening': {
		...fixedBoards('capture', at('h2e2 b7b3 b0c2 c9e7', 'b3')),
		kind: 'boss',
	},
};
