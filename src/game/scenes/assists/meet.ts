import type { IntroCard } from '@zp/nibble';
import type { IntroArtSlot } from '@zp/nibble/phaser';
import { type Level, meetsAt, type PieceStage, pieceStage } from '../../config';
import type { Kind } from '../../logic/xiangqi';
import { pieceFrame } from '../../view';
import type { AssistContext } from './round-assists';

const ART_PIECE = 120;
const ART_GAP = 24;

/** The red piece and the black one side by side, so the card shows both characters. */
const bothSides =
	(kind: Kind, stage: PieceStage): IntroArtSlot =>
	(scene, box) => {
		const offset = (ART_PIECE + ART_GAP) / 2;
		const image = (side: 'red' | 'black', x: number) =>
			scene.add.image(x, 0, pieceFrame({ side, kind }, stage)).setDisplaySize(ART_PIECE, ART_PIECE);
		return scene.add.container(box.x + box.width / 2, box.y + box.height / 2, [
			image('red', -offset),
			image('black', offset),
		]);
	};

/** The short card for a kind the player sees before its chapter teaches it; the General's is the welcome's own. */
export function meetCard(kind: Kind, stage: PieceStage): IntroCard {
	return {
		id: `meet.${kind}`,
		title: `meet.${kind}.title`,
		text: kind === 'general' ? 'meet.general.text' : `intro.${kind}.text`,
		art: bothSides(kind, stage),
	};
}

/** The meet cards this level owns, one after another; a card Seen has resolves at once. */
export async function meetPieces(ctx: AssistContext, level: Level): Promise<void> {
	for (const kind of meetsAt(level)) await ctx.introduce(meetCard(kind, pieceStage(level.id)));
}
