import type Phaser from 'phaser';
import type { PieceStage } from '../config';
import type { Move, Piece, Position, Square } from '../logic/xiangqi';
import { GRID, pieceFrame, pointOf } from '../view';
import { DEPTH } from './board-draw';

const MOVE_MS = 220;
const PIECE_SIZE = GRID * 0.94;

interface Placed {
	readonly sprite: Phaser.GameObjects.Image;
	readonly piece: Piece;
}

export class PieceLayer {
	private readonly placed = new Map<Square, Placed>();
	private readonly scene: Phaser.Scene;
	private readonly top: number;
	private stage: PieceStage;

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

	move(move: Move, done: () => void): void {
		const moving = this.placed.get(move.from) as Placed;
		this.placed.get(move.to)?.sprite.destroy();
		this.placed.delete(move.from);
		this.placed.set(move.to, moving);
		this.scene.tweens.add({
			targets: moving.sprite,
			...pointOf(move.to, this.top),
			duration: MOVE_MS,
			ease: 'Quad.easeOut',
			onComplete: done,
		});
	}
}
