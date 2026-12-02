import { reduceMotion } from '@zp/nibble/library/ui';
import { nudge } from '@zp/nibble/phaser';
import type Phaser from 'phaser';
import { FX_TIMING, type PieceStage, TOUCH_FX } from '../config';
import type { Move, Piece, Position, Square } from '../logic/xiangqi';
import { GRID, pieceFrame, pointOf } from '../view';
import { DEPTH } from './board-draw';
import { inkRipple } from './press-fx';

const { piece: FEEL, shake: SHAKE } = TOUCH_FX;
const SHADOW = { alpha: 0.28, drop: 0.14 } as const;
const RIPPLE_RADIUS = GRID * 0.45;
/** The disc art fills 125 of its 128 px, so neighbouring discs keep about 3% of a grid step between them. */
const PIECE_SIZE = GRID * 0.99;

interface Placed {
	readonly sprite: Phaser.GameObjects.Image;
	readonly piece: Piece;
}

export class PieceLayer {
	private readonly placed = new Map<Square, Placed>();
	private readonly scene: Phaser.Scene;
	private readonly top: number;
	private stage: PieceStage;
	/** The one scale tween of each sprite: a lift, a drop and a landing each stop the one before. */
	private readonly scaling = new Map<Phaser.GameObjects.Image, Phaser.Tweens.Tween>();
	private lifted: { sprite: Phaser.GameObjects.Image; shadow: Phaser.GameObjects.Arc } | null =
		null;

	constructor(scene: Phaser.Scene, top: number, stage: PieceStage) {
		this.scene = scene;
		this.top = top;
		this.stage = stage;
	}

	/** The look shown now; its textures must be baked. */
	get shown(): PieceStage {
		return this.stage;
	}

	setStage(stage: PieceStage): void {
		this.stage = stage;
		for (const { sprite, piece } of this.placed.values()) {
			sprite.setTexture(pieceFrame(piece, stage));
		}
	}

	draw(position: Position): void {
		this.lifted?.shadow.destroy();
		this.lifted = null;
		for (const tween of this.scaling.values()) tween.stop();
		this.scaling.clear();
		for (const { sprite } of this.placed.values()) sprite.destroy();
		this.placed.clear();
		position.board.forEach((piece, sq) => {
			if (!piece) return;
			const { x, y } = pointOf(sq, this.top);
			const sprite = this.scene.add
				.image(x, y, pieceFrame(piece, this.stage))
				.setDisplaySize(PIECE_SIZE, PIECE_SIZE)
				.setDepth(DEPTH.piece);
			this.placed.set(sq, { sprite, piece });
		});
	}

	/** Slides the piece; `done` gets the captured sprite, which is no longer the layer's to destroy. */
	move(move: Move, done: (captured: Phaser.GameObjects.Image | null) => void): void {
		const moving = this.placed.get(move.from) as Placed;
		const captured = this.placed.get(move.to)?.sprite.setDepth(DEPTH.piece - 0.1) ?? null;
		this.placed.delete(move.from);
		this.placed.set(move.to, moving);
		this.scene.tweens.add({
			targets: moving.sprite,
			...pointOf(move.to, this.top),
			duration: FEEL.slideMs,
			ease: 'Quad.easeOut',
			onComplete: () => {
				done(captured);
				this.land(moving.sprite, captured !== null);
			},
		});
	}

	/** Lifts the piece on `sq` over a soft shadow, and puts down the one lifted before; `null` only puts it down. */
	lift(sq: Square | null): void {
		if (this.lifted) {
			const { sprite, shadow } = this.lifted;
			shadow.destroy();
			sprite.setDepth(DEPTH.piece);
			this.scaleTo(sprite, 1, FEEL.dropMs, 'Quad.Out');
			this.lifted = null;
		}
		const sprite = sq === null ? undefined : this.placed.get(sq)?.sprite;
		if (!sprite) return;
		const shadow = this.scene.add
			.circle(
				sprite.x,
				sprite.y + PIECE_SIZE * SHADOW.drop,
				(PIECE_SIZE / 2) * FEEL.lift,
				0x000000,
				SHADOW.alpha,
			)
			.setDepth(DEPTH.piece - 0.05);
		sprite.setDepth(DEPTH.piece + 0.1);
		this.scaleTo(sprite, FEEL.lift, FEEL.liftMs, 'Back.Out');
		this.lifted = { sprite, shadow };
	}

	/** A tap that does nothing: the piece on `sq` shakes, or ink ripples where the finger landed on an empty point. */
	refuse(sq: Square, at: { readonly worldX: number; readonly worldY: number }): void {
		const sprite = this.placed.get(sq)?.sprite;
		if (sprite)
			nudge(this.scene, sprite, { amount: SHAKE.px, duration: SHAKE.ms, swings: SHAKE.swings });
		else inkRipple(this.scene, at.worldX, at.worldY, RIPPLE_RADIUS, DEPTH.mark);
	}

	/** A capture lands flattened and holds through the hit-stop before it springs back. */
	private land(sprite: Phaser.GameObjects.Image, hit: boolean): void {
		if (reduceMotion() || !sprite.active) return;
		const rest = restScale(sprite);
		if (hit) sprite.setScale(rest * FEEL.hit.x, rest * FEEL.hit.y);
		else sprite.setScale(rest * FEEL.land);
		this.scaleTo(
			sprite,
			1,
			FEEL.landMs,
			hit ? 'Back.Out' : 'Quad.Out',
			hit ? FX_TIMING.capture.hitStopMs : 0,
		);
	}

	/** Tweens to `share` of the piece's resting size; under reduced motion it rests at once. */
	private scaleTo(
		sprite: Phaser.GameObjects.Image,
		share: number,
		duration: number,
		ease: string,
		delay = 0,
	): void {
		this.scaling.get(sprite)?.stop();
		this.scaling.delete(sprite);
		if (reduceMotion()) {
			sprite.setScale(restScale(sprite));
			return;
		}
		this.scaling.set(
			sprite,
			this.scene.tweens.add({
				targets: sprite,
				scaleX: restScale(sprite) * share,
				scaleY: restScale(sprite) * share,
				duration,
				delay,
				ease,
				onComplete: () => this.scaling.delete(sprite),
			}),
		);
	}

	sprites(side: Piece['side']): Phaser.GameObjects.Image[] {
		return [...this.placed.values()].filter((p) => p.piece.side === side).map((p) => p.sprite);
	}
}

function restScale(sprite: Phaser.GameObjects.Image): number {
	return PIECE_SIZE / sprite.width;
}
