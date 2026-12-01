import type { GameContext, LevelRound } from '@zp/nibble';
import { applyHostCamera } from '@zp/nibble/library/platform';
import { type GameObjects, Scene } from 'phaser';
import { type Level, levelById, sagaLevels } from '../config';
import { t } from '../i18n';
import { type BotRun, createBot } from '../logic/bot';
import { playMove, type RoundState, revive, startRound } from '../logic/round-state';
import { legalMoves, type Move, type Square, toFen } from '../logic/xiangqi';
import { bakePieces, cells, GRID, hud, pieceFrame, pointOf } from '../view';
import { DEPTH, drawBackground, drawBoard, drawInfo, drawSelection } from './board-draw';
import { installDebugHook } from './debug-hook';
import { reportVerdict } from './round-report';
import { SCENE_BOARD } from './scene-keys';

/** Nodes the bot searches per frame: jitless V8 runs about 13–25 nodes per ms. */
const BOT_NODES_PER_FRAME = 30;
const MOVE_MS = 220;
const PIECE_SIZE = GRID * 0.94;
/** Room above the board for the goal line and the moves counter. */
const INFO_HEIGHT = 110;

type BoardContext = Pick<GameContext, 'begin' | 'paused'>;

/** Plays one level: red is the player, black the bot. */
export class BoardScene extends Scene {
	private readonly ctx: BoardContext;
	private level: Level = sagaLevels[0] as Level;
	private state: RoundState = startRound(this.level);
	private round: LevelRound | null = null;
	private bot: BotRun | null = null;
	private animating = false;
	private over = false;
	private top = 0;
	private selected: Square | null = null;
	private targets: Move[] = [];
	private marks: GameObjects.GameObject[] = [];
	private readonly sprites = new Map<Square, GameObjects.Image>();
	private movesText: GameObjects.Text | null = null;

	constructor(ctx: BoardContext) {
		super(SCENE_BOARD);
		this.ctx = ctx;
	}

	/** Phaser reuses the scene on Replay and Next, so every field is rebuilt here. */
	create(data: { readonly level?: number } = {}): void {
		applyHostCamera(this);
		this.level = levelById(data.level ?? 1) ?? (sagaLevels[0] as Level);
		this.state = startRound(this.level);
		this.bot = null;
		this.animating = false;
		this.over = false;
		this.selected = null;
		this.targets = [];
		this.marks = [];
		this.sprites.clear();

		bakePieces(this);
		drawBackground(this);
		const infoY = hud.layout().bottom + 30;
		this.top = infoY + INFO_HEIGHT - 30;
		this.movesText = drawInfo(this, this.level, infoY);
		drawBoard(this, this.level, this.top);
		this.drawPieces();
		for (const { sq, name } of cells()) {
			const { x, y } = pointOf(sq, this.top);
			this.add
				.zone(x, y, GRID, GRID)
				.setName(name)
				.setInteractive()
				.on('pointerdown', () => this.tap(sq));
		}
		this.showMovesLeft();
		this.round = this.ctx.begin({
			level: this.level.id,
			play: (level) => this.scene.restart({ level }),
			busy: () => this.busy(),
		});
		installDebugHook(this, () => this.describe());
	}

	override update(): void {
		if (!this.bot || this.ctx.paused) return;
		const move = this.bot.step(BOT_NODES_PER_FRAME);
		if (!move) return;
		this.bot = null;
		this.play(move);
	}

	private drawPieces(): void {
		this.state.position.board.forEach((piece, sq) => {
			if (!piece) return;
			const { x, y } = pointOf(sq, this.top);
			const sprite = this.add
				.image(x, y, pieceFrame(piece))
				.setDisplaySize(PIECE_SIZE, PIECE_SIZE)
				.setDepth(DEPTH.piece);
			this.sprites.set(sq, sprite);
		});
	}

	/** A move animates or the bot thinks. */
	private busy(): boolean {
		return this.animating || this.bot !== null;
	}

	private locked(): boolean {
		return this.over || this.busy() || this.ctx.paused || this.state.position.turn !== 'red';
	}

	/** A target plays the move; a red piece selects it, or unselects it when tapped again; anything else is ignored. */
	private tap(sq: Square): void {
		if (this.locked()) return;
		const move = this.targets.find((m) => m.to === sq);
		if (move) {
			this.select(null);
			this.play(move);
		} else if (this.state.position.board[sq]?.side === 'red') {
			this.select(sq === this.selected ? null : sq);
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
					);
	}

	private play(move: Move): void {
		this.state = playMove(this.state, move);
		this.showMovesLeft();
		const sprite = this.sprites.get(move.from) as GameObjects.Image;
		this.sprites.get(move.to)?.destroy();
		this.sprites.delete(move.from);
		this.sprites.set(move.to, sprite);
		this.animating = true;
		this.tweens.add({
			targets: sprite,
			...pointOf(move.to, this.top),
			duration: MOVE_MS,
			ease: 'Quad.easeOut',
			onComplete: () => {
				this.animating = false;
				this.advance();
			},
		});
	}

	/** After each move and a revive: end the round, start the bot's reply, or hand the turn to the player. */
	private advance(): void {
		const ended = reportVerdict(this.round as LevelRound, this.state, () => {
			this.state = revive(this.state);
			this.over = false;
			this.showMovesLeft();
			this.advance();
		});
		if (ended) {
			this.over = true;
			return;
		}
		const { position, history } = this.state;
		if (position.turn === 'black') {
			this.bot = createBot(this.level, position, history, { seed: this.level.id + history.length });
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
			goal: this.level.goal,
			movesLeft: this.state.movesLeft,
			selection: this.selected,
			targets: this.targets.map((m) => m.to),
			busy: this.busy(),
			over: this.over,
		};
	}
}
