import { makeText } from '@zp/nibble/library/ui';
import { Core, type Input, type Scene, Scenes } from 'phaser';
import { DESIGN_WIDTH, PICTURE_STAGE, type PieceStage, pieceStage } from '../config';
import { t } from '../i18n';
import { BOARD_HEIGHT, bakePieces, pieceFrame } from '../view';
import type { PieceLayer } from './board-pieces';
import { pressSpring, type Spring } from './press-fx';

/** From the board's bottom edge to the button's centre. */
const GAP = 50;
const SIZE = { w: 260, h: 76, token: 60, radius: 38 } as const;
const PAPER = 0xf6e3bd;
const WOOD = 0x7a4a24;
/** Game events that mean the finger may lift where the button cannot hear it. */
const FOCUS_LOST = [Core.Events.BLUR, Core.Events.HIDDEN];

/**
 * A hold button that shows every piece in the picture look while the finger is down. It costs no move and touches
 * no round state; a release, the finger sliding off, the game losing focus or a kit dialog puts the level's look back.
 */
export class ShowIcons {
	private readonly pieces: PieceLayer;
	private readonly levelStage: PieceStage;
	private readonly ctx: { readonly paused: boolean };
	private readonly spring: Spring;
	private holder: number | null = null;

	static forLevel(
		scene: Scene,
		levelId: number,
		pieces: PieceLayer,
		top: number,
		ctx: { readonly paused: boolean },
	): ShowIcons | null {
		if (pieceStage(levelId) === PICTURE_STAGE) return null;
		const at = { x: DESIGN_WIDTH / 2, y: top + BOARD_HEIGHT + GAP };
		return new ShowIcons(scene, pieces, at, ctx);
	}

	private constructor(
		scene: Scene,
		pieces: PieceLayer,
		at: { x: number; y: number },
		ctx: { readonly paused: boolean },
	) {
		this.pieces = pieces;
		this.levelStage = pieces.shown;
		this.ctx = ctx;
		bakePieces(scene, PICTURE_STAGE);
		const plate = scene.add
			.graphics()
			.fillStyle(PAPER)
			.fillRoundedRect(-SIZE.w / 2, -SIZE.h / 2, SIZE.w, SIZE.h, SIZE.radius)
			.lineStyle(4, WOOD)
			.strokeRoundedRect(-SIZE.w / 2, -SIZE.h / 2, SIZE.w, SIZE.h, SIZE.radius);
		const tokenX = -SIZE.w / 2 + SIZE.h / 2;
		const token = scene.add
			.image(tokenX, 0, pieceFrame({ side: 'red', kind: 'horse' }, PICTURE_STAGE))
			.setDisplaySize(SIZE.token, SIZE.token);
		const label = makeText(scene, {
			x: tokenX + SIZE.token / 2 + 10,
			text: t('board.showIcons'),
			size: 28,
			color: '#3b2614',
			originX: 0,
			maxWidth: SIZE.w - SIZE.h - 20,
		});
		this.spring = pressSpring(scene, scene.add.container(at.x, at.y, [plate, token, label]));
		const release = () => this.release();
		const lift = (pointer: Input.Pointer) => {
			if (pointer.id === this.holder) this.release(true);
		};
		const slideOff = (pointer: Input.Pointer) => {
			if (pointer.id === this.holder) this.release();
		};
		scene.add
			.zone(at.x, at.y, SIZE.w, SIZE.h)
			.setName('board.show-icons')
			.setInteractive()
			.on('pointerdown', (pointer: Input.Pointer) => this.hold(pointer.id))
			.on('pointerout', slideOff);
		const game = scene.game.events;
		scene.input.on('pointerup', lift);
		scene.input.on('pointerupoutside', lift);
		for (const event of FOCUS_LOST) game.on(event, release);
		// The kit pauses the scene under its dialogs, and a paused scene runs no update().
		scene.events.on(Scenes.Events.PAUSE, release);
		scene.events.once(Scenes.Events.SHUTDOWN, () => {
			for (const event of FOCUS_LOST) game.off(event, release);
			scene.events.off(Scenes.Events.PAUSE, release);
		});
	}

	update(): void {
		if (this.ctx.paused) this.release();
	}

	private hold(pointer: number): void {
		if (this.ctx.paused || this.holder !== null) return;
		this.holder = pointer;
		this.spring.down();
		this.pieces.setStage(PICTURE_STAGE);
	}

	/** Only a finger that lifts bounces the button; a pause or a lost focus puts it back quietly. */
	private release(lifted = false): void {
		if (this.holder === null) return;
		this.holder = null;
		if (lifted) this.spring.up();
		else this.spring.cancel();
		this.pieces.setStage(this.levelStage);
	}
}
