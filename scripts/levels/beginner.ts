import {
	FILES,
	fileOf,
	type Kind,
	legalMoves,
	RANKS,
	rankOf,
	type Side,
	type Square,
	square,
} from '../../src/game/logic/xiangqi/index.ts';
import type { Placement } from './board.ts';
import { allowed, type Cast, homeIn, pickKind } from './cast.ts';
import type { Drill, Motif } from './drills.ts';
import { type Layout, type Lessoned, near, piece, type Start } from './recipe.ts';
import type { Rng } from './rng.ts';

const TARGETS: readonly Kind[] = ['soldier', 'elephant', 'advisor', 'horse', 'cannon'];
const STUCK: readonly Kind[] = ['soldier', 'elephant', 'advisor', 'horse'];
const WALLS: readonly Kind[] = ['soldier', 'elephant', 'advisor'];
const SCREENS: readonly Kind[] = ['soldier', 'horse', 'elephant', 'advisor'];
const GUARDS: readonly Kind[] = ['chariot', 'horse', 'cannon'];

/** `count` squares on one random file or rank, at least `gap` apart, in a random direction. */
export function lineOf(rng: Rng, count: number, gap: number): Square[] {
	for (;;) {
		const byFile = rng.int(2) === 0;
		const fixed = rng.int(byFile ? FILES : RANKS);
		const steps = Array.from({ length: count }, () => rng.int(byFile ? RANKS : FILES));
		steps.sort((a, b) => a - b);
		if (steps.some((s, i) => i > 0 && s - (steps[i - 1] as number) < gap)) continue;
		if (rng.int(2) === 0) steps.reverse();
		return steps.map((s) => (byFile ? square(fixed, s) : square(s, fixed)));
	}
}

export const targetStuck = ({ position, goal }: Start): boolean =>
	goal.type === 'capture' && legalMoves({ ...position, turn: 'black' }, goal.square).length === 0;

const targetKinds = (d: Drill): readonly Kind[] => d.target?.kinds ?? (d.stuck ? STUCK : TARGETS);

/** The target on a free point, and the mover where the drill wants it. */
function freeMotif(rng: Rng, cast: Cast, d: Drill): Motif | null {
	const kind = pickKind(rng, cast, 'black', targetKinds(d));
	if (!kind) return null;
	const spots = homeIn(cast, 'black', kind).filter((sq) => !d.target || d.target.area.includes(sq));
	if (!spots.length) return null;
	const t = rng.pick(spots);
	const moverArea = d.from?.(t);
	const pieces: Placement[] = [];
	if (d.goal === 'capture') pieces.push(piece('black', kind, [t]));
	if (d.mover === 'general') return { pieces, t, ...(moverArea ? { redGeneral: moverArea } : {}) };
	if (d.mover) pieces.push(piece('red', d.mover, moverArea));
	return { pieces, t };
}

/** The target and a screen of `side` on one line, the mover first off it: no screen capture in one move. */
function screenMotif(rng: Rng, cast: Cast, d: Drill, side: Side): Motif | null {
	const [a = 0, b = 0, c = 0] = lineOf(rng, 3, 2);
	const offLine = (sq: Square) => fileOf(sq) !== fileOf(c) && rankOf(sq) !== rankOf(c);
	const fits = targetKinds(d).filter((k) => homeIn(cast, 'black', k).includes(a));
	const screens = SCREENS.filter((k) => homeIn(cast, side, k).includes(b));
	if (!fits.length || !screens.length) return null;
	const pieces = [piece('black', rng.pick(fits), [a]), piece(side, rng.pick(screens), [b])];
	if (d.mover) pieces.push(piece('red', d.mover, near(c, 3).filter(offLine)));
	return { pieces, t: a };
}

/** `n` pieces are asked for and no kind can be one. */
const short = (n: number | undefined, kinds: readonly Kind[]): boolean => !!n && !kinds.length;

/** The level a drill makes: its motif, then the extra red pieces, the generals, the walls and the guards. */
export function drill(d: Drill): Lessoned {
	const layout = (rng: Rng, cast: Cast): Layout | null => {
		const side = d.screen === 'any' ? rng.pick(['red', 'black'] as const) : d.screen;
		const motif = d.motif
			? d.motif(rng, cast)
			: side
				? screenMotif(rng, cast, d, side)
				: freeMotif(rng, cast, d);
		if (!motif) return null;
		const pieces = [...motif.pieces];
		for (const k of d.extra ?? [])
			pieces.push(piece('red', k, d.extraNear ? near(motif.t, d.extraNear) : undefined));
		pieces.push(
			piece('black', 'general', motif.blackGeneral),
			piece('red', 'general', motif.redGeneral),
		);
		const [redWalls, blackWalls] = d.walls ?? [0, 0];
		const nextToTarget = d.stuck ? near(motif.t, 1) : undefined;
		// Only the kinds that may stand next to the target, or a stuck target's walls find no point.
		const blackWallKinds = nextToTarget
			? WALLS.filter((k) => homeIn(cast, 'black', k).some((sq) => nextToTarget.includes(sq)))
			: allowed(cast, 'black', WALLS);
		const redWallKinds = allowed(cast, 'red', WALLS);
		const guards = allowed(cast, 'black', d.guardKinds ?? GUARDS);
		if (
			short(blackWalls, blackWallKinds) ||
			short(redWalls, redWallKinds) ||
			short(d.guards, guards)
		)
			return null;
		for (let i = 0; i < blackWalls; i++)
			pieces.push(piece('black', rng.pick(blackWallKinds), nextToTarget));
		for (let i = 0; i < redWalls; i++) pieces.push(piece('red', rng.pick(redWallKinds)));
		for (let i = 0; i < (d.guards ?? 0); i++) pieces.push(piece('black', rng.pick(guards)));
		if (d.goal === 'capture') return { pieces, target: 0 };
		return d.goal === 'reach' ? { pieces, star: motif.star ?? near(motif.t, 4) } : { pieces };
	};
	return {
		kind: 'puzzle',
		goal: d.goal,
		layout,
		budget: 300_000,
		accept: (s) => (!d.stuck || targetStuck(s)) && (!d.accept || d.accept(s)),
		...(d.mover ? { mover: d.mover } : {}),
		...(d.uses ? { uses: d.uses } : {}),
		...(d.teach ? { teach: d.teach } : {}),
	};
}
