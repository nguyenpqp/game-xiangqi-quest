import { fileOf, rankOf, type Square, square } from '../../../src/game/logic/xiangqi/index.ts';
import { drill } from '../beginner.ts';
import { homeOf, rect } from '../board.ts';
import { forkPair, forkReady, twoPrey } from '../motifs.ts';
import { type Course, type Focus, generals, type Lessoned, piece } from '../recipe.ts';

const LIT: Focus = { files: [0, 4], ranks: [5, 9] };
const litSquares = rect(LIT.files[0], LIT.files[1], LIT.ranks[0], LIT.ranks[1]);
const redPalace = homeOf('red', 'general').filter((sq) => fileOf(sq) > LIT.files[1]);

/** The lit corner: one Chariot capture along a rank, at least two points long. */
function corner(): Lessoned {
	return {
		kind: 'puzzle',
		goal: 'capture',
		layout: (rng) => ({
			pieces: [
				piece('red', 'chariot', litSquares),
				piece('black', rng.pick(['soldier', 'horse', 'cannon'] as const), litSquares),
				...generals(redPalace),
			],
			target: 1,
		}),
		mover: 'chariot',
		focus: LIT,
		budget: 10_000,
		accept: ({ at: [a = 0, b = 0] }) => {
			const df = Math.abs(fileOf(a) - fileOf(b));
			const dr = Math.abs(rankOf(a) - rankOf(b));
			return df >= 2 && dr === 0;
		},
	};
}

/** The Chariot sees the target past a red piece, which steps aside or the Chariot goes round. */
const capture = corner();
const { accept: _, mover: __, ...litCorner } = capture;
const ownBlock: Lessoned = {
	...litCorner,
	layout: (rng) => {
		const t = rng.pick(litSquares);
		const onFile = litSquares.filter(
			(s) => fileOf(s) === fileOf(t) && Math.abs(rankOf(s) - rankOf(t)) >= 2,
		);
		if (!onFile.length) return null;
		const blocked = rng.pick(onFile);
		const wall: Square = square(fileOf(t), (rankOf(t) + rankOf(blocked)) >> 1);
		return {
			pieces: [
				piece('black', 'soldier', [t]),
				piece('red', 'chariot', [blocked]),
				piece('red', 'horse', [wall]),
				...generals(redPalace),
			],
			target: 0,
		};
	},
};

export const CHARIOT: Course = {
	'learn:chariot.move': capture,
	'familiar:chariot.move': drill({ goal: 'reach', mover: 'chariot', walls: [2, 1] }),
	'learn:chariot.capture': capture,
	'familiar:chariot.capture': drill({
		goal: 'capture',
		mover: 'chariot',
		walls: [1, 1],
		motif: (r) => twoPrey(r, 'chariot'),
	}),
	'familiar:chariot.block': ownBlock,
	'chariot.unguarded': drill({
		goal: 'capture',
		mover: 'chariot',
		walls: [1, 0],
		guards: 1,
		motif: (r) =>
			twoPrey(
				r,
				'chariot',
				['soldier', 'advisor', 'elephant', 'horse', 'cannon'],
				['horse', 'cannon', 'soldier'],
			),
	}),
	'chariot.bait': drill({ goal: 'capture', mover: 'chariot', walls: [1, 2], guards: 1 }),
	'chariot.fork': drill({
		goal: 'captureAll',
		mover: 'chariot',
		walls: [1, 0],
		motif: (r) => forkPair(r, 'chariot'),
		accept: forkReady('chariot'),
	}),
};
