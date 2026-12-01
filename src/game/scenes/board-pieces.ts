import type Phaser from 'phaser';
import type { Move, Position, Square } from '../logic/xiangqi';
import { GRID, pieceFrame, pointOf } from '../view';
import { DEPTH } from './board-draw';

const MOVE_MS = 220;
const PIECE_SIZE = GRID * 0.94;

/** The piece sprites of the board, one per occupied square. */
export class PieceLayer {
	private readonly sprites = new Map<Square, Phaser.GameObjects.Image>();
	private readonly scene: Phaser.Scene;
	private readonly top: number;

	constructor(scene: Phaser.Scene, top: number) {
		this.scene = scene;
		this.top = top;
	}

	/** Replaces every sprite with the pieces of `position`. */
	draw(position: Position): void {
		for (const sprite of this.sprites.values()) sprite.destroy();
		this.sprites.clear();
		position.board.forEach((piece, sq) => {
			if (!piece) return;
			const { x, y } = pointOf(sq, this.top);
			const sprite = this.scene.add
				.image(x, y, pieceFrame(piece))
				.setDisplaySize(PIECE_SIZE, PIECE_SIZE)
				.setDepth(DEPTH.piece);
			this.sprites.set(sq, sprite);
		});
	}

	/** Slides the piece of `move` to its target, taking any piece there, then runs `done`. */
	move(move: Move, done: () => void): void {
		const sprite = this.sprites.get(move.from) as Phaser.GameObjects.Image;
		this.sprites.get(move.to)?.destroy();
		this.sprites.delete(move.from);
		this.sprites.set(move.to, sprite);
		this.scene.tweens.add({
			targets: sprite,
			...pointOf(move.to, this.top),
			duration: MOVE_MS,
			ease: 'Quad.easeOut',
			onComplete: done,
		});
	}
}
