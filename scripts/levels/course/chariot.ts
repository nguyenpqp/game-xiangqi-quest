import { fileOf, rankOf, type Square } from '../../../src/game/logic/xiangqi/index.ts';
import { drill } from '../beginner.ts';
import { ALL, homeOf, rect } from '../board.ts';
import { horseFrom, type Motif } from '../drills.ts';
import { ANY, forkPair, forkReady, kindOn, twoPrey } from '../motifs.ts';
import { blockedChariot, twinMovers } from '../motifs-shots.ts';
import { type Course, generals, type Lessoned, near, piece } from '../recipe.ts';
import type { Rng } from '../rng.ts';

const CORNER = { files: [0, 4], ranks: [5, 9] } as const;
const cornerSquares = rect(CORNER.files[0], CORNER.files[1], CORNER.ranks[0], CORNER.ranks[1]);
const redPalace = homeOf('red', 'general').filter((sq) => fileOf(sq) > CORNER.files[1]);

/** The corner: one Chariot that takes a black piece or reaches the star. */
function corner(goal: 'capture' | 'reach'): Lessoned {
	return {
		kind: 'puzzle',
		goal,
		layout: (rng) => ({
			pieces: [
				piece('red', 'chariot', cornerSquares),
				...(goal === 'capture'
					? [piece('black', rng.pick(['soldier', 'horse', 'cannon'] as const), cornerSquares)]
					: []),
				...generals(redPalace),
			],
			...(goal === 'capture' ? { target: 1 } : { star: cornerSquares }),
		}),
		mover: 'chariot',
		budget: 10_000,
	};
}

/** The first move: along a rank, at least two points long. */
const longRank = (a: Square, b: Square): boolean =>
	Math.abs(fileOf(a) - fileOf(b)) >= 2 && rankOf(a) === rankOf(b);

const reach = corner('reach');
const capture = corner('capture');

/** A red Chariot with a cheap black piece on its line, guarded by a black Horse: the bait. */
function guardedPrey(rng: Rng): Motif | null {
	const motif = twoPrey(rng, 'chariot', ANY, ['soldier', 'advisor', 'elephant']);
	const bait = motif?.pieces[1]?.area?.[0];
	if (!motif || bait === undefined) return null;
	motif.pieces.push(piece('black', 'horse', horseFrom(bait)));
	return motif;
}

/** A slow black target the Chariot must corner, off its lines, and a guarded bait on them. */
function cornered(rng: Rng): Motif | null {
	const tk = rng.pick(['elephant', 'advisor'] as const);
	const t = rng.pick(homeOf('black', tk));
	const c = rng.pick(
		near(t, 4).filter((sq) => fileOf(sq) !== fileOf(t) && rankOf(sq) !== rankOf(t)),
	);
	const x = rng.pick(
		ALL.filter((sq) => sq !== c && (fileOf(sq) === fileOf(c) || rankOf(sq) === rankOf(c))),
	);
	const xk = kindOn(rng, 'black', ['soldier', 'advisor', 'elephant'], x);
	if (!xk) return null;
	return {
		pieces: [
			piece('black', tk, [t]),
			piece('black', xk, [x]),
			piece('red', 'chariot', [c]),
			piece('black', 'horse', horseFrom(x)),
		],
		t,
	};
}

export const CHARIOT: Course = {
	'learn:chariot.move': {
		...reach,
		accept: ({ at: [c = 0], goal }) => 'square' in goal && longRank(c, goal.square),
	},
	'familiar:chariot.move': reach,
	'learn:chariot.capture': { ...capture, accept: ({ at: [c = 0, t = 0] }) => longRank(c, t) },
	'familiar:chariot.capture': drill({
		goal: 'capture',
		mover: 'chariot',
		motif: (r) => twoPrey(r, 'chariot'),
	}),
	'learn:chariot.block': drill({
		goal: 'capture',
		mover: 'chariot',
		motif: (r) => twinMovers(r, 'chariot'),
	}),
	'familiar:chariot.block': drill({
		goal: 'capture',
		mover: 'chariot',
		walls: [0, 1],
		stuck: true,
		motif: blockedChariot,
	}),
	'chariot.unguarded': drill({
		goal: 'capture',
		mover: 'chariot',
		walls: [1, 0],
		motif: guardedPrey,
	}),
	'chariot.bait': drill({
		goal: 'capture',
		mover: 'chariot',
		walls: [1, 2],
		guards: 1,
		motif: cornered,
	}),
	'chariot.fork': drill({
		goal: 'captureAll',
		mover: 'chariot',
		walls: [1, 0],
		motif: (r) => forkPair(r, 'chariot'),
		accept: forkReady('chariot'),
	}),
};
