import type { Goal } from '../../../src/game/config/index.ts';
import {
	fileOf,
	type Position,
	rankOf,
	type Square,
	square,
} from '../../../src/game/logic/xiangqi/index.ts';
import type { Placement } from '../board.ts';
import { type Lessoned, piece } from '../recipe.ts';

/** A board of a real game, red to move, and the goal's point: the piece to take or the point to reach. */
export interface Board {
	readonly position: Position;
	readonly aim?: Square;
}

const mirrorSquare = (sq: Square): Square => square(8 - fileOf(sq), rankOf(sq));

const mirror = ({ position, aim }: Board): Board => ({
	position: {
		...position,
		board: position.board.map((_, sq) => position.board[mirrorSquare(sq)] ?? null),
	},
	...(aim === undefined ? {} : { aim: mirrorSquare(aim) }),
});

/** The board's pieces, each held to its one point, with the goal's point marked. */
function layoutOf({ position, aim }: Board) {
	const pieces: Placement[] = [];
	let target = -1;
	position.board.forEach((p, sq) => {
		if (!p) return;
		if (sq === aim) target = pieces.length;
		pieces.push(piece(p.side, p.kind, [sq]));
	});
	if (aim === undefined) return { pieces };
	return { pieces, ...(target >= 0 ? { target } : { star: [aim] }) };
}

/** A recipe on one of `boards` or its mirror image, left for right. */
export function fixedBoards(goal: Goal['type'], ...boards: Board[]): Lessoned {
	const layouts = boards.flatMap((b) => [b, mirror(b)]).map(layoutOf);
	return { kind: 'puzzle', goal, layout: (rng) => rng.pick(layouts), budget: 400_000 };
}
