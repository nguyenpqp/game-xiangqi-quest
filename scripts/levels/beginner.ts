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
import { homeOf, type Placement, rect } from './board.ts';
import { DRILLS, type Drill } from './drills.ts';
import {
	type Draft,
	type Focus,
	generals,
	type Layout,
	near,
	piece,
	type Start,
} from './recipe.ts';
import type { Rng } from './rng.ts';

const TARGETS: readonly Kind[] = ['soldier', 'elephant', 'advisor', 'horse', 'cannon'];
const STUCK: readonly Kind[] = ['soldier', 'elephant', 'advisor', 'horse'];
const WALLS: readonly Kind[] = ['soldier', 'elephant', 'advisor'];
const SCREENS: readonly Kind[] = ['soldier', 'horse', 'elephant', 'advisor'];
const GUARDS: readonly Kind[] = ['chariot', 'horse', 'cannon'];

/** `count` squares in order along one random file or rank, each at least `gap` apart. */
function lineOf(rng: Rng, count: number, gap: number): Square[] {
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

/** The marked black piece has no legal move, so it cannot step off the marked square. */
const targetStuck = ({ position, goal }: Start): boolean =>
	goal.type === 'capture' && legalMoves({ ...position, turn: 'black' }, goal.square).length === 0;

/** Where the drill aims: the target's kind and square, where the mover starts, and any screen. */
interface Aim {
	kind: Kind;
	t: Square;
	moverArea?: readonly Square[];
	screen?: Placement;
}

const targetKinds = (d: Drill): readonly Kind[] => d.target?.kinds ?? (d.stuck ? STUCK : TARGETS);

/** The target anywhere its kind may stand, or in the drill's target area; the mover around it. */
function freeAim(rng: Rng, d: Drill): Aim {
	const kind = rng.pick(targetKinds(d));
	const t = rng.pick(homeOf('black', kind).filter((sq) => !d.target || d.target.area.includes(sq)));
	const moverArea = d.from?.(t);
	return moverArea ? { kind, t, moverArea } : { kind, t };
}

/** The target, one screen of `side` and the mover on one line, with room between them. */
function screenAim(rng: Rng, d: Drill, side: Side): Aim | null {
	const [a = 0, b = 0, c = 0] = lineOf(rng, 3, 2);
	const fits = targetKinds(d).filter((k) => homeOf('black', k).includes(a));
	const screens = SCREENS.filter((k) => homeOf(side, k).includes(b));
	if (!fits.length || !screens.length) return null;
	return {
		kind: rng.pick(fits),
		t: a,
		moverArea: [c],
		screen: piece(side, rng.pick(screens), [b]),
	};
}

/** A drill on the full board: target, screen, mover, other red pieces, generals, walls, guards. */
function drill(d: Drill): Draft {
	const layout = (rng: Rng): Layout | null => {
		const aim = d.screen ? screenAim(rng, d, d.screen) : freeAim(rng, d);
		if (!aim) return null;
		const pieces: Placement[] = [];
		if (d.goal === 'capture') pieces.push(piece('black', aim.kind, [aim.t]));
		if (aim.screen) pieces.push(aim.screen);
		if (d.mover && d.mover !== 'general') pieces.push(piece('red', d.mover, aim.moverArea));
		for (const k of d.extra ?? []) pieces.push(piece('red', k));
		pieces.push(...generals(d.mover === 'general' ? aim.moverArea : undefined));
		const [redWalls, blackWalls] = d.walls ?? [0, 0];
		const nextToTarget = d.stuck ? near(aim.t, 1) : undefined;
		for (let i = 0; i < blackWalls; i++) pieces.push(piece('black', rng.pick(WALLS), nextToTarget));
		for (let i = 0; i < redWalls; i++) pieces.push(piece('red', rng.pick(WALLS)));
		for (let i = 0; i < (d.guards ?? 0); i++) pieces.push(piece('black', rng.pick(GUARDS)));
		if (d.goal === 'capture') return { pieces, target: 0 };
		return d.goal === 'reach' ? { pieces, star: near(aim.t, 4) } : { pieces };
	};
	return {
		kind: 'puzzle',
		goal: d.goal,
		layout,
		moves: d.moves,
		budget: 300_000,
		accept: (s) => (!d.stuck || targetStuck(s)) && (!d.accept || d.accept(s)),
		...(d.mover ? { mover: d.mover } : {}),
		...(d.teach ? { teach: d.teach } : {}),
	};
}

interface Corner {
	focus: Focus;
	target: Kind;
	/** How the chariot and its target line up at the start. */
	align: 'file' | 'rank' | 'any';
	teach?: Kind;
}

/** Levels 1–3: a chariot and one black piece in a lit corner, taken in one move. */
const CORNERS: readonly Corner[] = [
	{ focus: { files: [0, 3], ranks: [6, 9] }, target: 'soldier', align: 'file', teach: 'chariot' },
	{ focus: { files: [0, 3], ranks: [6, 9] }, target: 'horse', align: 'rank' },
	{ focus: { files: [0, 4], ranks: [5, 9] }, target: 'cannon', align: 'any' },
];

function corner({ focus, target, align, teach }: Corner): Draft {
	const lit = rect(focus.files[0], focus.files[1], focus.ranks[0], focus.ranks[1]);
	const redPalace = homeOf('red', 'general').filter((sq) => fileOf(sq) > focus.files[1]);
	return {
		kind: 'puzzle',
		goal: 'capture',
		layout: () => ({
			pieces: [piece('red', 'chariot', lit), piece('black', target, lit), ...generals(redPalace)],
			target: 1,
		}),
		moves: [1, 1],
		mover: 'chariot',
		focus,
		budget: 10_000,
		// Not side by side, so the chariot visibly slides.
		accept: ({ at: [a = 0, b = 0] }) => {
			const df = Math.abs(fileOf(a) - fileOf(b));
			const dr = Math.abs(rankOf(a) - rankOf(b));
			return Math.max(df, dr) >= 2 && (align === 'any' || (align === 'file' ? df : dr) === 0);
		},
		...(teach ? { teach } : {}),
	};
}

/** The recipe of a beginner puzzle: levels 1–39 except the bosses. */
export function beginnerRecipe(id: number): Draft {
	const row = CORNERS[id - 1] ?? DRILLS[id];
	if (!row) throw new Error(`no beginner recipe for level ${id}`);
	return 'align' in row ? corner(row) : drill(row);
}
