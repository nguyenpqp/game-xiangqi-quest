import type Phaser from 'phaser';
import type { PieceStage } from '../config';
import type { Kind, Piece, Side } from '../logic/xiangqi';

/** The layer art is 128x128 on one centre. */
const SIZE = 128;
const CENTRE = SIZE / 2;
/** The paper face's radius inside the rim. */
const FACE_R = 52;
/** Half the height of a character glyph at scale 1 (the glyphs span about 65 to 89 px). */
const GLYPH_HALF = 39;
/** Gap between the glyph and the rim when the character sits at the bottom. */
const BOTTOM_GAP = 7;
/** How far the icon lifts to clear a character at the bottom. */
const ICON_LIFT = 8;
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

/** The texture key of a piece's face at `stage`, once `bakePieces` ran for that stage. */
export function pieceFrame(piece: Piece, stage: PieceStage): string {
	return `piece/${stage.fromLevel}/${piece.side}-${piece.kind}`;
}

/** Composes the disc, icon and character layers of `stage` into one texture per side and kind; a stage bakes once. */
export function bakePieces(scene: Phaser.Scene, stage: PieceStage): void {
	const bottom = stage.charAt === 'bottom';
	const iconY = bottom ? CENTRE - ICON_LIFT : CENTRE;
	const charY = bottom ? CENTRE + FACE_R - GLYPH_HALF * stage.charScale - BOTTOM_GAP : CENTRE;
	for (const side of SIDES) {
		for (const kind of KINDS) {
			const key = pieceFrame({ side, kind }, stage);
			if (scene.textures.exists(key)) continue;
			const texture = scene.textures.addDynamicTexture(key, SIZE, SIZE);
			if (!texture) continue;
			texture.stamp(`pieces/disc-${side}`, undefined, CENTRE, CENTRE);
			texture.stamp(`pieces/icon-${kind}`, undefined, CENTRE, iconY, {
				scale: stage.iconScale,
				alpha: stage.iconAlpha,
			});
			texture.stamp(`pieces/char-${side}-${kind}`, undefined, CENTRE, charY, {
				scale: stage.charScale,
			});
			texture.render();
		}
	}
}
