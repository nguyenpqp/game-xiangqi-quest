import { MATCH_MOVE_CAP, matchLevel, type Strength } from '../../src/game/config/index.ts';
import { matchBot, runToEnd } from '../../src/game/logic/bot/index.ts';
import { playMove, startRound, verdict } from '../../src/game/logic/round-state/index.ts';

/**
 * Plays full games from the start position, bot level against bot level, under the round's own rules: red moves
 * first, a side with no legal move loses, and the game is a draw after red's `MATCH_MOVE_CAP`th move. Tunes `MATCH`,
 * the cap and `minMoves`: each level must beat the one below it, and levels 4 and 5 must mate inside the cap.
 * Run: node --import ./scripts/levels/hooks.ts scripts/levels/match-ladder.ts [games per pair]
 */
type Winner = 'red' | 'black' | 'draw';

interface Game {
	readonly winner: Winner;
	readonly redMoves: number;
}

const time = new Map<Strength, { ms: number; moves: number }>();

/** One game under the round's own rules (`verdict`): a red win, a red loss, or the cap's draw. */
function play(red: Strength, black: Strength, seed: number): Game {
	let state = startRound(matchLevel(red), seed);
	for (;;) {
		const { position, history } = state;
		const strength = position.turn === 'red' ? red : black;
		const started = performance.now();
		const move = runToEnd(matchBot(position, strength, seed + history.length));
		const spent = time.get(strength) ?? { ms: 0, moves: 0 };
		time.set(strength, { ms: spent.ms + performance.now() - started, moves: spent.moves + 1 });
		state = playMove(state, move);
		const end = verdict(state);
		if (end === 'won') return { winner: 'red', redMoves: state.redMoves };
		if (end === 'mated') return { winner: 'black', redMoves: state.redMoves };
		if (end === 'outOfMoves') return { winner: 'draw', redMoves: state.redMoves };
	}
}

/** `games` games of `strong` vs `weak`, half with `strong` as red; the score counts a draw as half a win. */
function pair(strong: Strength, weak: Strength, games: number): void {
	let score = 0;
	let mates = 0;
	const lengths: string[] = [];
	for (let g = 0; g < games; g++) {
		const strongRed = g % 2 === 0;
		const game = strongRed ? play(strong, weak, g * 7_919) : play(weak, strong, g * 7_919);
		const strongSide = strongRed ? 'red' : 'black';
		if (game.winner === strongSide) {
			score++;
			mates++;
		} else if (game.winner === 'draw') score += 0.5;
		const mark = game.winner === 'draw' ? '=' : game.winner === strongSide ? '+' : '-';
		lengths.push(`${mark}${game.redMoves}${strongRed ? 'r' : 'b'}`);
	}
	console.log(
		`L${strong} vs L${weak}: score ${score}/${games}, L${strong} mates ${mates}/${games} | ${lengths.join(' ')}`,
	);
}

const games = Number(process.argv[2]) > 0 ? Number(process.argv[2]) : 10;
const started = performance.now();
console.log(
	`cap ${MATCH_MOVE_CAP} red moves; + win, - loss, = draw for the stronger level; r/b its colour`,
);
for (const strong of [2, 3, 4, 5] as const) pair(strong, (strong - 1) as Strength, games);
for (const strong of [4, 5] as const) pair(strong, 1, games);
for (const [level, { ms, moves }] of [...time].sort(([a], [b]) => a - b))
	console.log(
		`L${level}: ${(ms / moves).toFixed(1)} ms per move over ${moves} moves (Node, this PC)`,
	);
console.log(`total ${((performance.now() - started) / 1000).toFixed(0)} s`);
