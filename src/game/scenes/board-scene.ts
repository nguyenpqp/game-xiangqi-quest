import type { GameContext, LevelRound } from '@zp/nibble';
import { applyHostCamera } from '@zp/nibble/library/platform';
import { type GameObjects, Scene } from 'phaser';
import {
	CAPTURE_SHAKE,
	FINAL_SHAKE,
	isWelcome,
	type Level,
	matchRung,
	pieceStage,
	sagaLevels,
	sceneOf,
	versusBot,
} from '../config';
import { t } from '../i18n';
import { eased, heldTip, lockedTip, tapTip } from '../logic/assist';
import { type BotRun, createBot, stepFor } from '../logic/bot';
import { cardTopic } from '../logic/goal';
import {
	openMoves,
	playMove,
	type RoundState,
	revive,
	startRound,
	type Verdict,
	verdict,
} from '../logic/round-state';
import { inCheck, type Move, type Square, toFen } from '../logic/xiangqi';
import type { Profile } from '../persistence';
import { bakePieces, hud, playSfx, RESTART_EVENT, SFX, sceneImage } from '../view';
import { Assists } from './assists/assists';
import { type AssistContext, type BoardRound, streakOf } from './assists/round-assists';
import {
	drawBackground,
	drawBoard,
	drawCells,
	drawInfo,
	drawSelection,
	drawThinking,
} from './board-draw';
import { BoardFx } from './board-fx';
import { PieceLayer } from './board-pieces';
import { CheckCue } from './check-cue';
import { installDebugHook } from './debug-hook';
import { type BoardData, boardLevel } from './level-route';
import { dropGame, keepGame, startLevel } from './match-round';
import { reportVerdict } from './round-report';
import { RoundTips } from './round-tips';
import { SCENE_BOARD } from './scene-keys';
import { ShowIcons } from './show-icons';
import { beginRound, endWelcome } from './welcome-round';

const INFO_HEIGHT = 110;

type BoardContext = AssistContext & Pick<GameContext<undefined, Profile>, 'begin'>;

export class BoardScene extends Scene {
	private readonly ctx: BoardContext;
	private level: Level = sagaLevels[0] as Level;
	private thinking: GameObjects.Text | null = null;
	private state: RoundState = startRound(this.level);
	private round: BoardRound | null = null;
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
	private tips: RoundTips | null = null;
	private fx: BoardFx | null = null;
	/** The level whose last round ran out of moves; kept across the restart a Replay makes. */
	private lostOnMoves: number | null = null;

	constructor(ctx: BoardContext) {
		super(SCENE_BOARD);
		this.ctx = ctx;
	}

	/** Chapter 1's painting loads at boot; another chapter's loads the first time one of its levels starts. */
	preload(): void {
		const data = (this.sys.settings.data ?? {}) as BoardData;
		const { key, url } = sceneImage(sceneOf(boardLevel(data).id).image);
		if (!this.textures.exists(key)) this.load.image(key, url);
	}

	/** Phaser reuses the scene on Replay and Next, so every field is rebuilt here. */
	create(data: BoardData = {}): void {
		applyHostCamera(this);
		const base = boardLevel(data);
		const { level, freeHint } = eased(base, streakOf(this.ctx, base));
		this.level = level;
		this.state = startLevel(this.ctx, this.level);
		keepGame(this.ctx, this.state);
		this.bot = null;
		this.animating = false;
		this.over = false;
		this.selected = null;
		this.targets = [];
		this.marks = [];

		const stage = pieceStage(this.level.id);
		bakePieces(this, stage);
		const chapter = sceneOf(this.level.id);
		drawBackground(this, chapter);
		const infoY = hud.layout().bottom + 30;
		this.top = infoY + INFO_HEIGHT - 30;
		const info = drawInfo(this, this.level, infoY);
		this.movesText = info.moves;
		this.placeMarker = drawBoard(this, this.level, chapter, this.top);
		this.pieces = new PieceLayer(this, this.top, stage);
		this.pieces.draw(this.state.position);
		drawCells(this, this.top, (sq) => this.tap(sq));
		this.fx = new BoardFx(this, this.top);
		this.showIcons = ShowIcons.forLevel(this, this.level.id, this.pieces, this.top, this.ctx);
		this.tips = new RoundTips(this, this.top);
		this.checkCue = new CheckCue(this, this.top, (tip, urgent) => this.tips?.say(tip, urgent));
		this.thinking = this.fullGame ? drawThinking(this, this.top) : null;
		this.showMovesLeft();
		this.round = beginRound(this, this.ctx, this.level.id, () => this.busy(), this.fullGame);
		const lostOnMoves = this.lostOnMoves === this.level.id;
		this.lostOnMoves = null;
		this.assists = new Assists(this, this.ctx, this.round, this.level, this.top, {
			state: () => this.state,
			locked: () => this.locked(),
			restore: (state) => this.restore(state),
			say: (tip) => this.tips?.say(tip),
			// A level can open with red in check (the check.escape lesson): the cue waits for the goal card.
			// A game kept as red's move landed gets the bot's reply, as it would have, once the card closes.
			goalClosed: () => {
				this.checkCue?.show(this.state);
				if (this.state.position.turn === 'black') this.advance();
			},
			lostOnMoves,
			freeHint,
			info: [info.goal, info.moves],
		});
		installDebugHook(this, () => this.describe());
		this.game.events.on(RESTART_EVENT, this.restartLevel, this);
		this.events.once('shutdown', () =>
			this.game.events.off(RESTART_EVENT, this.restartLevel, this),
		);
	}

	/** The HUD's restart key: a new round of this level, which `begin` records as a quit of this one. */
	private restartLevel(): void {
		if (this.over || this.animating || this.ctx.paused) return;
		dropGame(this.ctx, this.level.id);
		this.scene.restart({ level: this.level.id });
	}

	override update(_time: number, delta: number): void {
		const hinting = this.assists?.update() ?? false;
		this.showIcons?.update();
		this.tips?.update(delta, this.ctx.paused, !hinting && !this.bot);
		this.thinking?.setVisible(this.bot !== null);
		if (!this.bot || this.ctx.paused) return;
		const move = stepFor(this.bot);
		if (!move) return;
		this.bot = null;
		this.play(move);
	}

	private get fullGame(): boolean {
		return matchRung(this.level) !== null;
	}

	private busy(): boolean {
		return this.animating || this.bot !== null;
	}

	private locked(): boolean {
		return (
			this.over ||
			this.busy() ||
			this.ctx.paused ||
			this.state.position.turn !== 'red' ||
			this.assists?.goalCard !== 'closed'
		);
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
			if (this.selected !== null && this.targets.length === 0) {
				this.pieces?.refuse(sq, this.input.activePointer);
				const held = heldTip(this.state, sq);
				this.checkCue?.locked(held !== null);
				const tip = held ?? lockedTip(this.state.position, sq, this.state.trail);
				if (tip) this.tips?.say(tip, true);
			}
		} else {
			this.pieces?.refuse(sq, this.input.activePointer);
			const tip =
				tapTip(this.state.position, this.selected, sq, this.state.trail) ??
				(this.selected === null ? null : heldTip(this.state, this.selected, sq));
			if (tip) this.tips?.say(tip, true);
		}
	}

	private select(sq: Square | null): void {
		for (const mark of this.marks) mark.destroy();
		this.selected = sq;
		this.pieces?.lift(sq);
		this.targets = sq === null ? [] : openMoves(this.state, sq);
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
		keepGame(this.ctx, state);
		this.select(null);
		this.pieces?.draw(state.position);
		this.placeMarker(state.goal);
		this.showMovesLeft();
		this.tips?.restored(state.position);
		this.checkCue?.show(state);
	}

	private play(move: Move): void {
		const before = this.state.position;
		const taken = before.board[move.to];
		this.state = playMove(this.state, move);
		// Kept before the move's animation and the reply: a Home tap during them must not take red's move back. A move
		// that ends the game is not kept, so a Home tap before its end is reported leaves the move to play again.
		if (!verdict(this.state)) keepGame(this.ctx, this.state);
		this.tips?.onMove(before, move, this.state.trail);
		this.checkCue?.clear();
		this.assists?.onMove(move);
		this.showMovesLeft();
		this.animating = true;
		this.pieces?.move(move, (captured) => {
			this.animating = false;
			if (captured && taken) {
				const shake = verdict(this.state) === 'won' ? FINAL_SHAKE : CAPTURE_SHAKE[taken.kind];
				this.fx?.capture(captured, move, shake);
			}
			this.placeMarker(this.state.goal);
			playSfx(taken ? SFX.capture : SFX.move);
			if (inCheck(this.state.position, this.state.position.turn)) playSfx(SFX.check);
			this.advance();
		});
	}

	private advance(): void {
		const ended = verdict(this.state);
		if (ended) {
			this.end(ended);
			return;
		}
		const { position, history, trail } = this.state;
		if (position.turn === 'black') {
			this.bot = createBot(this.level, position, history, {
				seed: this.state.seed + history.length,
				trail,
			});
		} else {
			keepGame(this.ctx, this.state);
			this.assists?.onRedTurn();
			this.checkCue?.show(this.state);
			this.tips?.onRedTurn(this.state);
		}
	}

	/** The win's beat runs while the kit already records it; a loss holds the fail screen, as busy, until its beat ends. */
	private end(ended: NonNullable<Verdict>): void {
		playSfx(ended === 'won' ? SFX.win : SFX.lose);
		this.tips?.clear();
		this.over = true;
		dropGame(this.ctx, this.level.id);
		if (isWelcome(this.level.id)) {
			const won = ended === 'won';
			void endWelcome(
				this,
				this.ctx,
				this.round as BoardRound,
				won,
				won ? this.fx?.win() : undefined,
			);
			return;
		}
		this.assists?.record.ended(this.state);
		if (ended === 'outOfMoves') this.lostOnMoves = this.level.id;
		const report = (celebration?: Promise<void>) =>
			reportVerdict(this.round as LevelRound, this.state, () => this.revived(), celebration);
		if (ended === 'won') {
			report(this.fx?.win());
			return;
		}
		// No loss on the board, a draw or black held: the red pieces stay standing.
		if (ended === 'repeated' || ended === 'held' || (ended === 'outOfMoves' && this.fullGame)) {
			report();
			return;
		}
		this.animating = true;
		this.fx?.lose(this.pieces?.sprites('red') ?? [], () => {
			this.animating = false;
			report();
		});
	}

	private revived(): void {
		this.fx?.clearLoss();
		this.state = revive(this.state);
		this.assists?.record.revived();
		this.lostOnMoves = null;
		this.over = false;
		this.showMovesLeft();
		this.advance();
	}

	private showMovesLeft(): void {
		this.movesText?.setText(t('board.movesLeft', { count: this.state.movesLeft }));
	}

	private describe(): unknown {
		return {
			level: this.level.id,
			scene: sceneOf(this.level.id).topic,
			fen: toFen(this.state.position),
			turn: this.state.position.turn,
			inCheck: inCheck(this.state.position, 'red'),
			goal: this.state.goal,
			lesson: cardTopic(this.level),
			bot: versusBot(this.level),
			movesLeft: this.state.movesLeft,
			selection: this.selected,
			pieceStage: this.pieces?.shown.iconShare,
			targets: this.targets.map((m) => m.to),
			busy: this.busy(),
			goalCard: this.assists?.goalCard === 'open',
			over: this.over,
			assists: this.assists?.describe(),
			tip: this.tips?.key ?? null,
		};
	}
}
