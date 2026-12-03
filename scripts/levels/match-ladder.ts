import { MATCH_MOVE_CAP, matchLevel, type Strength } from '../../src/game/config/index.ts';
import { matchBot, runToEnd } from '../../src/game/logic/bot/index.ts';
import { playMove, startRound, verdict } from '../../src/game/logic/round-state/index.ts';

/**
 * Plays full games from the start position, bot level against bot level, under the round's own rules: red moves
 * first, a side with no move it may play loses, a third occurrence of a position is a draw unless one side checked
 * throughout (its third check is banned), and the game is a draw after red's `MATCH_MOVE_CAP`th move. Tunes `MATCH`,
 * the cap and `minMoves`: each level must beat the one below it, and levels 4 and 5 must mate inside the cap.
 * Run: node --import ./scripts/levels/hooks.ts scripts/levels/match-ladder.ts [games per pair]
 */
type Winner = 'red' | 'black' | 'draw' | 'repeat';

interface Game {
	readonly winner: Winner;
	readonly redMoves: number;
}

const MARK: Partial<Record<Winner, string>> = { draw: '=', repeat: '~' };

const time = new Map<Strength, { ms: number; moves: number }>();

/** One game under the round's own rules (`verdict`): a red win, a red loss, the cap's draw, or a draw by repetition. */
function play(red: Strength, black: Strength, seed: number): Game {
	let state = startRound(matchLevel(red), seed);
	for (;;) {
		const { position, history, trail } = state;
		const strength = position.turn === 'red' ? red : black;
		const started = performance.now();
		const move = runToEnd(matchBot(position, strength, seed + history.length, trail));
		const spent = time.get(strength) ?? { ms: 0, moves: 0 };
		time.set(strength, { ms: spent.ms + performance.now() - started, moves: spent.moves + 1 });
		state = playMove(state, move);
		const end = verdict(state);
		if (end === 'won') return { winner: 'red', redMoves: state.redMoves };
		if (end === 'mated') return { winner: 'black', redMoves: state.redMoves };
		if (end === 'outOfMoves') return { winner: 'draw', redMoves: state.redMoves };
		if (end === 'repeated') return { winner: 'repeat', redMoves: state.redMoves };
	}
}

/** `games` games of `strong` vs `weak`, half with `strong` as red; the score counts a draw as half a win. */
function pair(strong: Strength, weak: Strength, games: number): void {
	let score = 0;
	let mates = 0;
	let repeats = 0;
	const lengths: string[] = [];
	for (let g = 0; g < games; g++) {
		const strongRed = g % 2 === 0;
		const game = strongRed ? play(strong, weak, g * 7_919) : play(weak, strong, g * 7_919);
		const strongSide = strongRed ? 'red' : 'black';
		if (game.winner === strongSide) {
			score++;
			mates++;
		} else if (game.winner === 'draw' || game.winner === 'repeat') score += 0.5;
		if (game.winner === 'repeat') repeats++;
		const mark = game.winner === strongSide ? '+' : (MARK[game.winner] ?? '-');
		lengths.push(`${mark}${game.redMoves}${strongRed ? 'r' : 'b'}`);
	}
	console.log(
		`L${strong} vs L${weak}: score ${score}/${games}, L${strong} mates ${mates}/${games}, repeats ${repeats} | ${lengths.join(' ')}`,
	);
}

const games = Number(process.argv[2]) > 0 ? Number(process.argv[2]) : 10;
const started = performance.now();
console.log(
	`cap ${MATCH_MOVE_CAP} red moves; + win, - loss, = cap draw, ~ repeat draw for the stronger level; r/b its colour`,
);
for (const strong of [2, 3, 4, 5] as const) pair(strong, (strong - 1) as Strength, games);
for (const strong of [4, 5] as const) pair(strong, 1, games);
for (const [level, { ms, moves }] of [...time].sort(([a], [b]) => a - b))
	console.log(
		`L${level}: ${(ms / moves).toFixed(1)} ms per move over ${moves} moves (Node, this PC)`,
	);
console.log(`total ${((performance.now() - started) / 1000).toFixed(0)} s`);
