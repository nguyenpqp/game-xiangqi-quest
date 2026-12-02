import { stepFor } from '../bot';
import type { RoundState } from '../round-state';
import {
	applyMove,
	attackedBy,
	inCheck,
	type Kind,
	type Move,
	type Position,
	reaches,
	type Square,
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
				| (typeof CANT_GO)[Kind];
	  }
	| { readonly key: 'assist.pieceLost'; readonly piece: Kind };

/**
 * The tip for a tap on `sq`, red to move, that neither moves the selected piece nor selects a red piece: a black
 * piece is the opponent's; a square the selected piece's rule cannot reach gets that rule. A square the rule reaches
 * but check forbids points at the check; one a pin forbids gets nothing.
 */
export function tapTip(position: Position, selected: Square | null, sq: Square): Tip | null {
	const target = position.board[sq];
	const piece = selected === null ? null : position.board[selected];
	if (selected !== null && piece && reaches(position, selected, sq)) {
		return inCheck(position, 'red') ? { key: 'assist.checkTip' } : null;
	}
	if (target?.side === 'black') return { key: 'assist.notYours' };
	return piece ? { key: CANT_GO[piece.kind] } : null;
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

	/** Before `move` is played on `before`; gives the position after a black capture, for the scene to flash. */
	onMove(before: Position, move: Move): Position | null {
		if (before.turn === 'red') {
			this.clear();
			return null;
		}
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
