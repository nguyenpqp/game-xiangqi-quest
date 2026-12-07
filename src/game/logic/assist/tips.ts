import { stepFor } from '../bot';
import { openMoves, type RoundState } from '../round-state';
import {
	allowedMoves,
	applyMove,
	attackedBy,
	type Ban,
	banOf,
	inCheck,
	type Kind,
	legalMoves,
	type Move,
	type Position,
	type Refusal,
	type Repeat,
	refusalOf,
	repeatWarning,
	type Square,
	safetyRefusals,
	type Trail,
} from '../xiangqi';
import { startTrackCheck } from './hint';
import { TipQueue } from './tip-queue';

const CANT_GO = {
	chariot: 'assist.cantGo.rook',
	cannon: 'assist.cantGo.cannon',
	horse: 'assist.cantGo.horse',
	elephant: 'assist.cantGo.elephant',
	advisor: 'assist.cantGo.advisor',
	general: 'assist.cantGo.general',
	soldier: 'assist.cantGo.soldier',
} as const satisfies Record<Kind, string>;

/** Refusals by a rule the board does not show: each has its own line, `assist.why.<refusal>`. */
type Why = Exclude<Refusal, 'ownPiece' | 'shape' | 'blocked' | 'palace'>;

/** A tip line with no params; `assist.pieceLost` names the lost piece's kind. */
export type Tip =
	| {
			readonly key:
				| 'assist.checkTip'
				| 'assist.checkLocked'
				| 'assist.offTrack'
				| 'assist.cantWin'
				| 'assist.notYours'
				| 'assist.lastMove'
				| 'assist.firstMove'
				| 'assist.freeHint'
				| 'assist.why.held'
				| (typeof CANT_GO)[Kind]
				| `assist.why.${Why | Ban}`
				| `assist.repeat.${Repeat}`;
	  }
	| { readonly key: 'assist.pieceLost'; readonly piece: Kind };

/**
 * The tip for a tap on `sq`, red to move, that neither moves the selected piece nor selects a red piece: the rule
 * that refuses the move. In check, a move that leaves the General attacked points at the check; a black piece the
 * selected kind cannot reach in any way is the opponent's. A legal move the repeat rules ban names the ban.
 */
export function tapTip(
	position: Position,
	selected: Square | null,
	sq: Square,
	trail: Trail,
): Tip | null {
	const piece = selected === null ? null : position.board[selected];
	const black = position.board[sq]?.side === 'black';
	if (selected === null || !piece) return black ? { key: 'assist.notYours' } : null;
	const why = refusalOf(position, { from: selected, to: sq });
	switch (why) {
		case null: {
			const ban = banOf(trail, position, { from: selected, to: sq });
			return ban ? { key: `assist.why.${ban}` } : null;
		}
		case 'ownPiece':
			return null;
		case 'selfCheck':
			return { key: inCheck(position, 'red') ? 'assist.checkTip' : 'assist.why.selfCheck' };
		case 'shape':
			return { key: black ? 'assist.notYours' : CANT_GO[piece.kind] };
		case 'blocked':
		case 'palace':
			return { key: CANT_GO[piece.kind] };
		default:
			return { key: `assist.why.${why}` };
	}
}

/**
 * The tip for a tap on a red piece with no allowed move: the repeat rules ban every legal one, named by the first one's ban; out of check, the
 * General rule that pins it, if one does.
 */
export function lockedTip(position: Position, sq: Square, trail: Trail): Tip | null {
	const first = legalMoves(position, sq)[0];
	const ban =
		first && allowedMoves(trail, position, sq).length === 0 ? banOf(trail, position, first) : null;
	if (ban) return { key: `assist.why.${ban}` };
	if (inCheck(position, 'red')) return null;
	const why = safetyRefusals(position, sq)[0]?.why;
	return why ? { key: `assist.why.${why}` } : null;
}

/**
 * The tip for a tap that asks for a move the round refuses because it leaves black held (`openMoves`): the move
 * from `from` to `to`, or with no `to`, any move of a piece that has none left.
 */
export function heldTip(state: RoundState, from: Square, to?: Square): Tip | null {
	const open = openMoves(state, from);
	const allowed = allowedMoves(state.trail, state.position, from);
	const refused =
		to === undefined
			? open.length === 0 && allowed.length > 0
			: allowed.some((m) => m.to === to) && !open.some((m) => m.to === to);
	return refused ? { key: 'assist.why.held' } : null;
}

/** Squares black attacks that black does not stand on, for the piece-lost flash. */
export function attackedSquares(position: Position): Square[] {
	return [...attackedBy(position, 'black')].filter((sq) => position.board[sq]?.side !== 'black');
}

/**
 * Which tips a round says, and when: a red move makes every tip stale; black capturing a red piece names it; one move
 * left says so; a proven no-win after a red move says to change course, or after a lost piece that the round is lost.
 * The off-track check is stepped by the scene on frames no other search uses.
 */
export class RoundTipRules {
	readonly queue = new TipQueue<Tip>();
	private track: ReturnType<typeof startTrackCheck> | null = null;
	private lost = false;

	get searching(): boolean {
		return this.track !== null;
	}

	/**
	 * `move` was played on `before`, giving `trail`; gives the position after a black capture, for the scene to flash.
	 * A move into a position for the second time warns of the third; after black's, only of a draw.
	 */
	onMove(before: Position, move: Move, trail: Trail): Position | null {
		const warning = repeatWarning(trail);
		if (before.turn === 'red') {
			this.clear();
			if (warning) this.queue.say({ key: `assist.repeat.${warning}` });
			return null;
		}
		if (warning === 'draw') this.queue.say({ key: 'assist.repeat.draw' });
		const { position, captured } = applyMove(before, move);
		if (captured?.side !== 'red') return null;
		this.lost = true;
		this.queue.say({ key: 'assist.pieceLost', piece: captured.kind });
		return position;
	}

	/** Red is to move after black's reply. */
	onRedTurn(state: RoundState): void {
		if (state.movesLeft === 1) this.queue.say({ key: 'assist.lastMove' });
		this.track = startTrackCheck(state);
	}

	/** Runs the off-track check for one frame's time. */
	stepTrack(): void {
		const result = this.track && stepFor(this.track);
		if (!result) return;
		this.track = null;
		if (result === 'noWin')
			this.queue.say({ key: this.lost ? 'assist.cantWin' : 'assist.offTrack' });
	}

	clear(): void {
		this.queue.clear();
		this.track = null;
		this.lost = false;
	}
}
