import { fileOf, rankOf, type Square, square } from '../../../src/game/logic/xiangqi/index.ts';
import { drill } from '../beginner.ts';
import { ALL, homeOf, rect } from '../board.ts';
import { type Cast, pickKind } from '../cast.ts';
import type { Motif } from '../drills.ts';
import { between } from '../geometry.ts';
import { forkPair, forkReady, twoPrey } from '../motifs.ts';
import { blockedChariot, twinMovers } from '../motifs-shots.ts';
import { type Course, generals, type Lessoned, piece } from '../recipe.ts';
import type { Rng } from '../rng.ts';

const CORNER = { files: [0, 4], ranks: [5, 9] } as const;
const cornerSquares = rect(CORNER.files[0], CORNER.files[1], CORNER.ranks[0], CORNER.ranks[1]);
const redPalace = homeOf('red', 'general').filter((sq) => fileOf(sq) > CORNER.files[1]);
/** Black's half below its palace, where a black Soldier that may not move yet stands. */
const riverBank = rect(0, 8, 3, 4);

/** The corner: one Chariot that reaches the star, or takes a black piece on the bank of the river. */
function corner(goal: 'capture' | 'reach'): Lessoned {
	const area = goal === 'capture' ? riverBank : cornerSquares;
	return {
		kind: 'puzzle',
		goal,
		layout: (rng, cast) => {
			const prey =
				goal === 'capture' && pickKind(rng, cast, 'black', ['soldier', 'horse', 'cannon']);
			if (prey === null) return null;
			return {
				pieces: [
					piece('red', 'chariot', area),
					...(prey ? [piece('black', prey, area)] : []),
					...generals(redPalace),
				],
				...(prey ? { target: 1 } : { star: area }),
			};
		},
		mover: 'chariot',
		budget: 10_000,
	};
}

/** The first move: along a rank, at least two points long. */
const longRank = (a: Square, b: Square): boolean =>
	Math.abs(fileOf(a) - fileOf(b)) >= 2 && rankOf(a) === rankOf(b);

/** The points on the file and rank of `sq`, but `sq`. */
const linesOf = (sq: Square): Square[] =>
	ALL.filter((s) => s !== sq && (fileOf(s) === fileOf(sq) || rankOf(s) === rankOf(sq)));

const reach = corner('reach');
const capture = corner('capture');

/**
 * A red Chariot with a black Soldier on its line, the bait, and a black Chariot off that line that guards the bait;
 * the target, a Soldier off the red Chariot's lines.
 */
function guardedBait(rng: Rng, cast: Cast): Motif | null {
	const motif = twoPrey(rng, cast, 'chariot', ['soldier'], ['soldier']);
	const bait = motif?.pieces[1]?.area?.[0];
	const c = motif?.pieces[2]?.area?.[0];
	if (!motif || bait === undefined || c === undefined) return null;
	const guard = linesOf(bait).filter((sq) => !between(c, sq)?.includes(bait));
	motif.pieces.push(piece('black', 'chariot', guard));
	return motif;
}

/**
 * On an edge file a black Chariot, the bait Soldier under it and the red Chariot further down. The target, a Soldier
 * two files in on the black Chariot's rank, shuts that Chariot in, so it never reaches a check.
 */
function edgeBait(rng: Rng, cast: Cast): Motif | null {
	if (!cast.blackMoves.has('chariot') || !cast.black.has('soldier')) return null;
	const e = rng.pick([0, 8]);
	const t = square(e === 0 ? 2 : 6, 3);
	return {
		pieces: [
			piece('black', 'soldier', [t]),
			piece('black', 'soldier', [square(e, 4)]),
			piece('black', 'chariot', [square(e, 3)]),
			piece('red', 'chariot', rect(e, e, 5, 9)),
		],
		t,
	};
}

/** The black General's palace points off file 4: a Chariot that takes a Soldier, always on an even file, gives no check. */
const sidePalace = homeOf('black', 'general').filter((sq) => fileOf(sq) !== 4);

/** The motif with the black General aside. */
const aside =
	(motif: (rng: Rng, cast: Cast) => Motif | null) =>
	(rng: Rng, cast: Cast): Motif | null => {
		const m = motif(rng, cast);
		return m && { ...m, blackGeneral: sidePalace };
	};

/** Two black Soldiers and a red Chariot, anywhere their kinds may stand. */
const soldierPair = (): Motif => ({
	pieces: [piece('black', 'soldier'), piece('black', 'soldier'), piece('red', 'chariot')],
	t: 0,
});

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
		motif: aside((r, c) => twoPrey(r, c, 'chariot', ['soldier'], ['soldier'])),
	}),
	'learn:chariot.block': drill({
		goal: 'capture',
		mover: 'chariot',
		motif: (r, c) => twinMovers(r, c, 'chariot'),
	}),
	'familiar:chariot.block': drill({
		goal: 'capture',
		mover: 'chariot',
		motif: aside(blockedChariot),
	}),
	'chariot.unguarded': drill({
		goal: 'capture',
		mover: 'chariot',
		motif: aside(guardedBait),
	}),
	'chariot.bait': drill({
		goal: 'capture',
		mover: 'chariot',
		motif: aside(edgeBait),
	}),
	'chariot.captureAll': drill({ goal: 'captureAll', mover: 'chariot', motif: aside(soldierPair) }),
	'chariot.twoPrey': drill({
		goal: 'captureAll',
		mover: 'chariot',
		motif: aside((r, c) => forkPair(r, c, 'chariot')),
		accept: forkReady('chariot'),
	}),
	'chariot.fork': drill({
		goal: 'captureAll',
		mover: 'chariot',
		motif: aside((r, c) => forkPair(r, c, 'chariot')),
		accept: forkReady('chariot'),
	}),
};
