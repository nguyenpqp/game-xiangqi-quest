import { GameObjects, type Scene, TintModes } from 'phaser';
import { type PieceStage, piecePlacement } from '../config';
import type { Kind, Piece, Side } from '../logic/xiangqi';

/** The layer art is 128x128 on one centre. */
const SIZE = 128;
const CENTRE = SIZE / 2;
/** The illustration takes its side's ink: the red characters' vermilion, the black characters' near-black. */
const ICON_INK: Record<Side, number> = { red: 0xb01810, black: 0x181010 };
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
	return `piece/${stage.iconShare}/${piece.side}-${piece.kind}`;
}

/** Composes the disc, icon and character layers of `stage` into one texture per side and kind; a stage bakes once. */
export function bakePieces(scene: Scene, stage: PieceStage): void {
	// A stamp only multiplies its tint, which leaves black ink black, so the icon draws through a FILL-tinted image.
	const icon = new GameObjects.Image(scene, 0, 0, 'pieces/icon-general');
	icon.setTintMode(TintModes.FILL);
	for (const side of SIDES) {
		for (const kind of KINDS) {
			const key = pieceFrame({ side, kind }, stage);
			if (scene.textures.exists(key)) continue;
			const texture = scene.textures.addDynamicTexture(key, SIZE, SIZE);
			if (!texture) continue;
			const place = piecePlacement(stage, side, kind);
			texture.stamp(`pieces/disc-${side}`, undefined, CENTRE, CENTRE);
			if (place.icon) {
				icon
					.setTexture(place.icon.key)
					.setPosition(place.icon.x, place.icon.y)
					.setScale(place.icon.scale)
					.setTint(ICON_INK[side]);
				texture.draw(icon);
			}
			texture.stamp(place.char.key, undefined, place.char.x, place.char.y, {
				scale: place.char.scale,
			});
			texture.render();
		}
	}
	icon.destroy();
}
