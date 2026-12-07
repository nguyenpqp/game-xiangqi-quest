import {
	CURRICULUM,
	endlessRung,
	MATCH_MOVE_CAP,
	matchOf,
	type Odds,
	RUNGS,
	type Rung,
	SAGA_SIZE,
	TOP_RUNG,
} from '../../src/game/config/index.ts';
import { matchBot, runToEnd } from '../../src/game/logic/bot/index.ts';
import { playMove, startRound, verdict } from '../../src/game/logic/round-state/index.ts';

/**
 * Plays full games, rung against rung, under the round's own rules: red moves first, a side with no move it may play
 * loses, a third occurrence of a position is a draw unless one side's loop ranks higher (check above chase above
 * idle: its third check or chase is banned), and the game is a draw after red's `MATCH_MOVE_CAP`th move. Tunes `RUNG_LIMITS`: each rung must beat the one below.
 * `odds` plays the top rung as red against each full game of A whole game, as its row sets it: the Hint must win
 * every game, or the run exits 1. `endless` plays it against each rung of the endless curve, from the first level on it.
 * Run: node --import ./scripts/levels/hooks.ts scripts/levels/match-ladder.ts [games] [seed offset] [rungs | odds |
 * endless]
 * `rungs` lists pairs, comma-separated: `n` plays rung n against n - 1, `a-b` rung a against b. Default: each rung
 * against the one below, then the top rung against rung 1, which must mate inside the cap.
 */
/** How a game ended for one side: the red side in `play`, the stronger rung in `pair`. */
type Result = 'win' | 'loss' | 'cap' | 'repeat';

const MARK: Record<Result, string> = { win: '+', loss: '-', cap: '=', repeat: '~' };

interface Game {
	readonly result: Result;
	readonly redMoves: number;
}

const time = new Map<Rung, { ms: number; moves: number }>();

/** One game from the start less black's `odds`, under the round's own rules (`verdict`), as red sees it. */
function play(red: Rung, black: Rung, seed: number, odds: Odds = []): Game {
	let state = startRound(matchOf(0, { rung: black, odds }), seed);
	for (;;) {
		const { position, history, trail } = state;
		const rung = position.turn === 'red' ? red : black;
		const started = performance.now();
		const move = runToEnd(matchBot(position, rung, seed + history.length, trail));
		const spent = time.get(rung) ?? { ms: 0, moves: 0 };
		time.set(rung, { ms: spent.ms + performance.now() - started, moves: spent.moves + 1 });
		state = playMove(state, move);
		const end = verdict(state);
		if (end === 'won') return { result: 'win', redMoves: state.redMoves };
		if (end === 'mated') return { result: 'loss', redMoves: state.redMoves };
		if (end === 'outOfMoves') return { result: 'cap', redMoves: state.redMoves };
		if (end === 'repeated') return { result: 'repeat', redMoves: state.redMoves };
	}
}

/** One-sided sign test: the chance of `wins` or more wins in `wins + losses` fair coin flips. */
function signP(wins: number, losses: number): number {
	const n = wins + losses;
	let p = 0;
	let c = 1;
	for (let k = 0; k <= n; k++) {
		if (k >= wins) p += c;
		c = (c * (n - k)) / (k + 1);
	}
	return p / 2 ** n;
}

/** Each result's count, and the median and range of the red moves of `games`. */
function summary(games: readonly Game[]): Record<Result, number> & { lengths: string } {
	const count = { win: 0, loss: 0, cap: 0, repeat: 0 };
	for (const g of games) count[g.result]++;
	const moves = games.map((g) => g.redMoves).sort((a, b) => a - b);
	const mid = moves.length >> 1;
	const median = moves.length % 2 ? moves[mid] : ((moves[mid - 1] ?? 0) + (moves[mid] ?? 0)) / 2;
	return { ...count, lengths: `red moves median ${median} range ${moves[0]}-${moves.at(-1)}` };
}

const SEED_STEP = 7_919;
const FLIP: Record<Result, Result> = { win: 'loss', loss: 'win', cap: 'cap', repeat: 'repeat' };

/** `games` games of rung `strong` vs `weak`, half with `strong` as red; the score counts a draw as half a win. */
function pair(strong: Rung, weak: Rung, games: number, offset: number): number {
	const played = Array.from({ length: games }, (_, g): Game => {
		const seed = (offset + g) * SEED_STEP;
		if (g % 2 === 0) return play(strong, weak, seed);
		const game = play(weak, strong, seed);
		return { ...game, result: FLIP[game.result] };
	});
	const { win, loss, cap, repeat, lengths } = summary(played);
	const marks = played.map((g, i) => `${MARK[g.result]}${g.redMoves}${i % 2 === 0 ? 'r' : 'b'}`);
	console.log(
		`R${strong} vs R${weak}: score ${win + (cap + repeat) / 2}/${games}, W ${win} L ${loss} cap ${cap} repeat ` +
			`${repeat}, sign p ${signP(win, loss).toFixed(4)}, ${lengths} | ${marks.join(' ')}`,
	);
	return win;
}

/** A full game the Hint's engine plays red in: its level, the bot's rung and black's odds. */
type HintRow = { readonly id: number; readonly rung: Rung; readonly odds?: Odds };

/** The full games of A whole game, each row's rung and odds. */
const ROWS: HintRow[] = CURRICULUM.flatMap((r) =>
	r.play?.kind === 'match' ? [{ id: r.id, ...r.play }] : [],
);

/** The first endless level of each rung of the curve, up to the top. */
function endlessRows(): HintRow[] {
	const first = new Map<Rung, number>();
	for (let id = SAGA_SIZE + 1; !first.has(TOP_RUNG); id++)
		if (!first.has(endlessRung(id))) first.set(endlessRung(id), id);
	return [...first].map(([rung, id]) => ({ id, rung }));
}

/** `games` games of the top rung as red, the Hint's engine, against each row's bot; false if one is not a win. */
function hintGames(rows: readonly HintRow[], games: number, offset: number): boolean {
	let all = true;
	for (const row of rows) {
		const played = Array.from({ length: games }, (_, g) =>
			play(TOP_RUNG, row.rung, (offset + g) * SEED_STEP, row.odds),
		);
		const { win, loss, cap, repeat, lengths } = summary(played);
		all &&= win === games;
		console.log(
			`L${row.id} R${row.rung} odds ${(row.odds ?? []).join('+') || 'none'}: red wins ${win}/${games}, ` +
				`L ${loss} cap ${cap} repeat ${repeat}, ${lengths} | ` +
				played.map((g) => `${MARK[g.result]}${g.redMoves}`).join(' '),
		);
	}
	return all;
}

const games = Number(process.argv[2]) > 0 ? Number(process.argv[2]) : 20;
const offset = Number(process.argv[3]) || 0;
const which = process.argv[4];
const started = performance.now();
console.log(
	`cap ${MATCH_MOVE_CAP} red moves; ${games} games from seed offset ${offset}; ` +
		'+ win, - loss, = cap draw, ~ repeat draw for the stronger rung (red in odds); r/b its colour',
);
if (which === 'odds') {
	if (!hintGames(ROWS, games, offset)) {
		console.log(`FAIL: rung ${TOP_RUNG} did not mate a row's bot inside the cap in every game`);
		process.exitCode = 1;
	}
} else if (which === 'endless') {
	hintGames(endlessRows(), games, offset);
} else {
	const pairs = which
		? which.split(',').map((item) => {
				const [strong = 0, weak = strong - 1] = item.split('-').map(Number);
				return [strong, weak];
			})
		: [...RUNGS.slice(1).map((r) => [r, r - 1]), [TOP_RUNG, 1]];
	for (const [strong, weak] of pairs)
		if (!RUNGS.includes(strong as Rung) || !RUNGS.includes(weak as Rung))
			throw new Error(`No such rung pair: ${strong}-${weak}; rungs are 1 to ${TOP_RUNG}`);
	for (const [strong, weak] of pairs) {
		const wins = pair(strong as Rung, weak as Rung, games, offset);
		if (strong === TOP_RUNG && weak === 1 && wins < games) {
			console.log(`FAIL: rung ${TOP_RUNG} did not mate rung 1 inside the cap in every game`);
			process.exitCode = 1;
		}
	}
}
for (const [rung, { ms, moves }] of [...time].sort(([a], [b]) => a - b))
	console.log(
		`R${rung}: ${(ms / moves).toFixed(1)} ms per move over ${moves} moves (Node, this PC)`,
	);
console.log(`total ${((performance.now() - started) / 1000).toFixed(0)} s`);
