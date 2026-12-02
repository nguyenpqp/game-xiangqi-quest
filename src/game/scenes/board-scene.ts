import type { GameContext, LevelRound } from '@zp/nibble';
import { applyHostCamera } from '@zp/nibble/library/platform';
import { type GameObjects, Scene } from 'phaser';
import { type Level, pieceStage, sagaLevels } from '../config';
import { t } from '../i18n';
import { type BotRun, createBot, stepFor } from '../logic/bot';
import { playMove, type RoundState, revive, startRound, verdict } from '../logic/round-state';
import { inCheck, legalMoves, type Move, type Square, toFen } from '../logic/xiangqi';
import type { Profile } from '../persistence';
import { bakePieces, hud, playSfx, SFX } from '../view';
import { Assists } from './assists/assists';
import type { AssistContext } from './assists/round-assists';
import { drawBackground, drawBoard, drawCells, drawInfo, drawSelection } from './board-draw';
import { PieceLayer } from './board-pieces';
import { CheckCue } from './check-cue';
import { installDebugHook } from './debug-hook';
import { playableLevel } from './level-route';
import { reportVerdict } from './round-report';
import { SCENE_BOARD, SCENE_MAP } from './scene-keys';
import { ShowIcons } from './show-icons';

const INFO_HEIGHT = 110;

type BoardContext = AssistContext & Pick<GameContext<undefined, Profile>, 'begin' | 'toast'>;

export class BoardScene extends Scene {
	private readonly ctx: BoardContext;
	private level: Level = sagaLevels[0] as Level;
	private state: RoundState = startRound(this.level);
	private round: LevelRound | null = null;
	private bot: BotRun | null = null;
	private assists: Assists | null = null;
	private animating = false;
	private over = false;
	private top = 0;
	private selected: Square | null = null;
	private targets: Move[] = [];
	private marks: GameObjects.GameObject[] = [];
	private pieces: PieceLayer | null = null;
	private movesText: GameObjects.Text | null = null;
	private placeMarker: (goal: RoundState['goal']) => void = () => {};
	private showIcons: ShowIcons | null = null;
	private checkCue: CheckCue | null = null;

	constructor(ctx: BoardContext) {
		super(SCENE_BOARD);
		this.ctx = ctx;
	}

	/** Phaser reuses the scene on Replay and Next, so every field is rebuilt here. */
	create(data: { readonly level?: number } = {}): void {
		applyHostCamera(this);
		this.level = playableLevel(data.level ?? 1) ?? (sagaLevels[0] as Level);
		this.state = startRound(this.level);
		this.bot = null;
		this.animating = false;
		this.over = false;
		this.selected = null;
		this.targets = [];
		this.marks = [];

		const stage = pieceStage(this.level.id);
		bakePieces(this, stage);
		drawBackground(this);
		const infoY = hud.layout().bottom + 30;
		this.top = infoY + INFO_HEIGHT - 30;
		this.movesText = drawInfo(this, this.level, infoY);
		this.placeMarker = drawBoard(this, this.level, this.top);
		this.pieces = new PieceLayer(this, this.top, stage);
		this.pieces.draw(this.state.position);
		drawCells(this, this.top, (sq) => this.tap(sq));
		this.showIcons = ShowIcons.forLevel(this, this.level.id, this.pieces, this.top, this.ctx);
		this.checkCue = new CheckCue(this, this.top, (text, options) => this.ctx.toast(text, options));
		this.showMovesLeft();
		this.round = this.ctx.begin({
			level: this.level.id,
			play: (level) => this.scene.restart({ level }),
			// Phaser keeps the map's last data when start gets none, so `{}` drops a `level` from the boot.
			home: () => this.scene.start(SCENE_MAP, {}),
			busy: () => this.busy(),
		});
		this.assists = new Assists(this, this.ctx, this.round, this.level, this.top, {
			state: () => this.state,
			locked: () => this.locked(),
			restore: (state) => this.restore(state),
		});
		installDebugHook(this, () => this.describe());
	}

	override update(): void {
		this.assists?.update();
		this.showIcons?.update();
		if (!this.bot || this.ctx.paused) return;
		const move = stepFor(this.bot);
		if (!move) return;
		this.bot = null;
		this.play(move);
	}

	private busy(): boolean {
		return this.animating || this.bot !== null;
	}

	private locked(): boolean {
		return this.over || this.busy() || this.ctx.paused || this.state.position.turn !== 'red';
	}

	private tap(sq: Square): void {
		if (this.locked()) return;
		this.assists?.input();
		const move = this.targets.find((m) => m.to === sq);
		if (move) {
			this.select(null);
			this.play(move);
		} else if (this.state.position.board[sq]?.side === 'red') {
			playSfx(SFX.tap);
			this.select(sq === this.selected ? null : sq);
			if (this.selected !== null && this.targets.length === 0) this.checkCue?.locked();
		}
	}

	private select(sq: Square | null): void {
		for (const mark of this.marks) mark.destroy();
		this.selected = sq;
		this.targets = sq === null ? [] : legalMoves(this.state.position, sq);
		this.marks =
			sq === null
				? []
				: drawSelection(
						this,
						sq,
						this.targets,
						(to) => this.state.position.board[to] !== null,
						this.top,
					).concat(this.assists?.onSelect(sq, this.targets) ?? []);
	}

	private restore(state: RoundState): void {
		this.state = state;
		this.select(null);
		this.pieces?.draw(state.position);
		this.placeMarker(state.goal);
		this.showMovesLeft();
		this.checkCue?.show(state.position);
	}

	private play(move: Move): void {
		const capture = this.state.position.board[move.to] !== null;
		this.state = playMove(this.state, move);
		this.checkCue?.clear();
		this.assists?.onMove(move);
		this.showMovesLeft();
		this.animating = true;
		this.pieces?.move(move, () => {
			this.animating = false;
			this.placeMarker(this.state.goal);
			playSfx(capture ? SFX.capture : SFX.move);
			if (inCheck(this.state.position, this.state.position.turn)) playSfx(SFX.check);
			this.advance();
		});
	}

	private advance(): void {
		const ended = reportVerdict(this.round as LevelRound, this.state, () => {
			this.state = revive(this.state);
			this.assists?.record.revived();
			this.over = false;
			this.showMovesLeft();
			this.advance();
		});
		if (ended) {
			playSfx(verdict(this.state) === 'won' ? SFX.win : SFX.lose);
			this.assists?.record.ended(this.state);
			this.over = true;
			return;
		}
		const { position, history } = this.state;
		if (position.turn === 'black') {
			this.bot = createBot(this.level, position, history, { seed: this.level.id + history.length });
		} else {
			this.assists?.onRedTurn();
			this.checkCue?.show(position);
		}
	}

	private showMovesLeft(): void {
		this.movesText?.setText(t('board.movesLeft', { count: this.state.movesLeft }));
	}

	private describe(): unknown {
		return {
			level: this.level.id,
			fen: toFen(this.state.position),
			turn: this.state.position.turn,
			inCheck: inCheck(this.state.position, 'red'),
			goal: this.state.goal,
			movesLeft: this.state.movesLeft,
			selection: this.selected,
			pieceStage: this.pieces?.shown.fromLevel,
			targets: this.targets.map((m) => m.to),
			busy: this.busy(),
			over: this.over,
			assists: this.assists?.describe(),
		};
	}
}
