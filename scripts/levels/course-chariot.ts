import type { Lesson } from '../../src/game/config/index.ts';
import { fileOf, rankOf, type Square, square } from '../../src/game/logic/xiangqi/index.ts';
import { drill } from './beginner.ts';
import { homeOf, rect } from './board.ts';
import { forkPair, forkReady, twoPrey } from './motifs.ts';
import { type Draft, type Focus, generals, piece } from './recipe.ts';

const LIT: Focus = { files: [0, 4], ranks: [5, 9] };
const litSquares = rect(LIT.files[0], LIT.files[1], LIT.ranks[0], LIT.ranks[1]);
const redPalace = homeOf('red', 'general').filter((sq) => fileOf(sq) > LIT.files[1]);

/** The lit corner of levels 1–3: one Chariot capture, at least two points long, along a rank or a file. */
function corner(lesson: Lesson, along: 'rank' | 'file'): Draft {
	return {
		kind: 'puzzle',
		goal: 'capture',
		lesson,
		layout: (rng) => ({
			pieces: [
				piece('red', 'chariot', litSquares),
				piece('black', rng.pick(['soldier', 'horse', 'cannon'] as const), litSquares),
				...generals(redPalace),
			],
			target: 1,
		}),
		moves: [1, 1],
		mover: 'chariot',
		focus: LIT,
		budget: 10_000,
		accept: ({ at: [a = 0, b = 0] }) => {
			const df = Math.abs(fileOf(a) - fileOf(b));
			const dr = Math.abs(rankOf(a) - rankOf(b));
			return Math.max(df, dr) >= 2 && (along === 'file' ? df : dr) === 0;
		},
		...(lesson === 'chariot.rank' ? { teach: 'chariot' as const } : {}),
	};
}

/** Level 3: one Chariot sees the target past a red piece; the other Chariot has the open line. */
const { accept: _, ...litCorner } = corner('chariot.ownBlock', 'rank');
const ownBlock: Draft = {
	...litCorner,
	layout: (rng) => {
		const t = rng.pick(litSquares);
		const onFile = litSquares.filter(
			(s) => fileOf(s) === fileOf(t) && Math.abs(rankOf(s) - rankOf(t)) >= 2,
		);
		const onRank = litSquares.filter(
			(s) => rankOf(s) === rankOf(t) && Math.abs(fileOf(s) - fileOf(t)) >= 2,
		);
		if (!onFile.length || !onRank.length) return null;
		const blocked = rng.pick(onFile);
		const wall: Square = square(fileOf(t), (rankOf(t) + rankOf(blocked)) >> 1);
		return {
			pieces: [
				piece('black', rng.pick(['soldier', 'horse', 'cannon'] as const), [t]),
				piece('red', 'chariot', [blocked]),
				piece('red', 'horse', [wall]),
				piece('red', 'chariot', onRank),
				...generals(redPalace),
			],
			target: 0,
		};
	},
};

export const CHARIOT: readonly Draft[] = [
	corner('chariot.rank', 'rank'),
	corner('chariot.file', 'file'),
	ownBlock,
	drill({
		lesson: 'chariot.value',
		goal: 'capture',
		moves: [1, 1],
		mover: 'chariot',
		walls: [1, 1],
		motif: (r) => twoPrey(r, 'chariot'),
	}),
	drill({ lesson: 'chariot.turn', goal: 'reach', moves: [2, 2], mover: 'chariot', walls: [2, 1] }),
	drill({
		lesson: 'chariot.unguarded',
		goal: 'capture',
		moves: [1, 2],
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
	drill({
		lesson: 'chariot.avoid',
		goal: 'capture',
		moves: [2, 2],
		mover: 'chariot',
		walls: [1, 2],
		guards: 1,
		stuck: true,
	}),
	drill({
		lesson: 'chariot.bait',
		goal: 'capture',
		moves: [2, 3],
		mover: 'chariot',
		walls: [1, 2],
		guards: 1,
		stuck: true,
	}),
	drill({
		lesson: 'chariot.fork',
		goal: 'captureAll',
		moves: [3, 4],
		mover: 'chariot',
		walls: [1, 0],
		motif: (r) => forkPair(r, 'chariot'),
		accept: forkReady('chariot'),
	}),
];
