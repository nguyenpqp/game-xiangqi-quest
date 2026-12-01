import type Phaser from 'phaser';
import type { Kind, Piece, Side } from '../logic/xiangqi';

/** The layer art is 128x128 on one centre. */
const SIZE = 128;
const SIDES: readonly Side[] = ['red', 'black'];
const KINDS: readonly Kind[] = [
	'general',
	'advisor',
	'elephant',
	'horse',
	'chariot',
	'cannon',
	'soldier',
];
/** The L1–10 look: a large illustration with a small character at the bottom of the face. */
const ICON = { scale: 0.8, y: SIZE / 2 - 8 };
const CHAR = { scale: 0.24, y: SIZE / 2 + 34 };

/** The texture key of a piece's face, once `bakePieces` ran. T08 swaps the look behind this key. */
export function pieceFrame(piece: Piece): string {
	return `piece/${piece.side}-${piece.kind}`;
}

/** Composes the disc, icon and character layers into one texture per side and kind, once per game. */
export function bakePieces(scene: Phaser.Scene): void {
	for (const side of SIDES) {
		for (const kind of KINDS) {
			const key = pieceFrame({ side, kind });
			if (scene.textures.exists(key)) continue;
			const texture = scene.textures.addDynamicTexture(key, SIZE, SIZE);
			if (!texture) continue;
			texture.stamp(`pieces/disc-${side}`, undefined, SIZE / 2, SIZE / 2);
			texture.stamp(`pieces/icon-${kind}`, undefined, SIZE / 2, ICON.y, { scale: ICON.scale });
			texture.stamp(`pieces/char-${side}-${kind}`, undefined, SIZE / 2, CHAR.y, {
				scale: CHAR.scale,
			});
			texture.render();
		}
	}
}
