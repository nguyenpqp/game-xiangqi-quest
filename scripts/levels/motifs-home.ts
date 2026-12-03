import {
	fileOf,
	type Kind,
	rankOf,
	type Square,
	square,
} from '../../src/game/logic/xiangqi/index.ts';
import { ALL, homeOf, type Placement } from './board.ts';
import { type Cast, kindOn } from './cast.ts';
import type { Motif } from './drills.ts';
import { INVADERS } from './motifs.ts';
import { piece } from './recipe.ts';
import type { Rng } from './rng.ts';

/** A piece's moves on an empty board, from one point to the next. */
export type Steps = (sq: Square) => Square[];

const PALACE = homeOf('red', 'general');
const ADVISOR = homeOf('red', 'advisor');
const apart = (a: Square, b: Square) => [
	Math.abs(fileOf(a) - fileOf(b)),
	Math.abs(rankOf(a) - rankOf(b)),
];

export const advisorSteps: Steps = (sq) =>
	ADVISOR.filter((to) => apart(sq, to).every((d) => d === 1));
export const generalSteps: Steps = (sq) =>
	PALACE.filter((to) => {
		const [df = 0, dr = 0] = apart(sq, to);
		return df + dr === 1;
	});

/** The points `n` moves from `from` and no fewer, never through `skip`. */
export function ringOf(
	next: Steps,
	from: Square,
	n: number,
	skip: readonly Square[] = [],
): Square[] {
	let seen = new Set([from, ...skip]);
	let edge = [from];
	for (let i = 0; i < n; i++) {
		edge = [...new Set(edge.flatMap(next))].filter((sq) => !seen.has(sq));
		seen = new Set([...seen, ...edge]);
	}
	return edge;
}

/** The points a piece on `from` stands on, at red's turn, on its fastest walks of `n` moves to `t`. */
export function walkOf(
	next: Steps,
	from: Square,
	t: Square,
	n: number,
	skip: readonly Square[] = [],
): Square[] {
	const out = [from];
	let edge = [from];
	for (let i = 1; i < n; i++) {
		edge = [...new Set(edge.flatMap(next))].filter(
			(sq) => !skip.includes(sq) && ringOf(next, sq, n - i, skip).includes(t),
		);
		out.push(...edge);
	}
	return out;
}

/** The black General on a palace file other than `file`'s. */
export const blackGeneralOff = (file: number): Square[] =>
	homeOf('black', 'general').filter((sq) => fileOf(sq) !== file);

/** The red General off `busy`, and the black General on another file. */
export function generals(
	rng: Rng,
	busy: readonly Square[],
): Pick<Motif, 'redGeneral' | 'blackGeneral'> | null {
	const free = PALACE.filter((sq) => !busy.includes(sq));
	if (!free.length) return null;
	const g = rng.pick(free);
	return { redGeneral: [g], blackGeneral: blackGeneralOff(fileOf(g)) };
}

/** The points a black Soldier on `sq`, across the river, steps to or attacks. */
export const soldierReach = (sq: Square): Square[] =>
	[sq + 9, sq - 1, sq + 1].filter(
		(to) => ALL.includes(to) && apart(sq, to).reduce((a, b) => a + b) === 1,
	);

/** Black Soldiers on every point a black Soldier on `t` could step to: it cannot move. */
export const soldierWalls = (t: Square): Placement[] =>
	soldierReach(t).map((sq) => piece('black', 'soldier', [sq]));

/** The identity or the mirror across the middle file, at random. */
export const mirror = (rng: Rng): ((sq: Square) => Square) =>
	rng.int(2) === 0 ? (sq) => sq : (sq) => square(8 - fileOf(sq), rankOf(sq));

/** A red Advisor and the goal point `n` steps off. */
export function advisorStar(rng: Rng, n: number): Motif | null {
	const a = rng.pick(ADVISOR);
	const t = rng.pick([null, ...ringOf(advisorSteps, a, n)]);
	if (t === null) return null;
	const g = generals(rng, walkOf(advisorSteps, a, t, n));
	return g && { pieces: [piece('red', 'advisor', [a])], t, star: [t], ...g };
}

/**
 * A black invader `n` steps from a red Advisor, never beside the red General. Taken in 2, it is a black Soldier that
 * its own Soldiers hem in.
 */
export function advisorPrey(rng: Rng, cast: Cast, n: number): Motif | null {
	const t = rng.pick(ADVISOR);
	const a = rng.pick([null, ...ringOf(advisorSteps, t, n)]);
	if (a === null) return null;
	const kind: Kind | null = n === 1 ? kindOn(rng, cast, 'black', INVADERS, t) : 'soldier';
	if (!kind) return null;
	const walls = n === 1 ? [] : soldierWalls(t);
	const busy = [
		...walkOf(advisorSteps, a, t, n),
		...generalSteps(t),
		...(n === 1 ? [] : soldierReach(t)),
	];
	busy.push(...walls.flatMap((w) => soldierReach(w.area?.[0] ?? -1)));
	const g = generals(rng, busy);
	return (
		g && { pieces: [piece('black', kind, [t]), piece('red', 'advisor', [a]), ...walls], t, ...g }
	);
}

/**
 * A black Soldier in a corner of red's back rank, penned by two more: it gets out on the third reply. A red Chariot
 * reaches its file only along one rank, where a red Advisor on its palace corner stands in the way: the Advisor
 * steps aside, the Chariot runs, then takes. The red General shuts the next rank, a red Soldier the file above.
 */
export function advisorDoor(rng: Rng): Motif {
	const flip = mirror(rng);
	const at = (f: number, r: number) => flip(square(f, r));
	const pieces = [
		piece('black', 'soldier', [at(8, 9)]),
		piece('black', 'soldier', [at(7, 9)]),
		piece('black', 'soldier', [at(6, 9)]),
		piece('red', 'advisor', [at(5, 7)]),
		piece(
			'red',
			'chariot',
			[0, 1, 2, 3, 4].map((f) => at(f, 7)),
		),
		piece('red', 'soldier', [at(8, 6)]),
	];
	const g = at(5, 8);
	return { pieces, t: at(8, 9), redGeneral: [g], blackGeneral: blackGeneralOff(fileOf(g)) };
}
