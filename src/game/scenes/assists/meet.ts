import type { IntroCard } from '@zp/nibble';
import type { IntroArtSlot } from '@zp/nibble/phaser';
import {
	ideaAt,
	type Level,
	meetsAt,
	type PieceStage,
	pieceStage,
	repeatRules,
	ruleDiagram,
	versusBot,
} from '../../config';
import type { Kind } from '../../logic/xiangqi';
import { pieceFrame } from '../../view';
import { drawDiagram } from '../rule-diagram';
import type { AssistContext } from './round-assists';

const ART_PIECE = 120;
const ART_GAP = 24;
const ART_DIAGRAM = 200;

/** The red piece and the black one side by side, so the card shows both characters. */
export const bothSides =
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

/** The short card for a kind the player sees before its chapter teaches it: its name only, how it moves waits for its chapter. */
export function meetCard(kind: Kind, stage: PieceStage): IntroCard {
	return {
		id: `meet.${kind}`,
		title: `meet.${kind}.title`,
		text: `meet.${kind}.text`,
		art: bothSides(kind, stage),
	};
}

/** The meet cards this level owns, one after another; a card Seen has resolves at once. */
export async function meetPieces(ctx: AssistContext, level: Level): Promise<void> {
	for (const kind of meetsAt(level)) await ctx.introduce(meetCard(kind, pieceStage(level.id)));
}

/** What a round played out against the bot is, on an Intro card, once, before the first round of its kind. */
export async function introduceRound(ctx: AssistContext, level: Level): Promise<void> {
	if (versusBot(level) === null) return;
	await ctx.introduce({
		id: `intro.${level.kind}`,
		title: `intro.${level.kind}.title`,
		text: `intro.${level.kind}.text`,
		art: pieceFrame({ side: 'red', kind: 'general' }, pieceStage(level.id)),
	});
}

/** The repeat rules' Intro card, once, before the first round they apply to. */
export async function introduceRepeat(ctx: AssistContext, level: Level): Promise<void> {
	if (!repeatRules(level)) return;
	await ctx.introduce({
		id: 'intro.repeat',
		title: 'intro.repeat.title',
		text: 'intro.repeat.text',
		art: pieceFrame({ side: 'red', kind: 'chariot' }, pieceStage(level.id)),
	});
}

/** An idea's Intro card on its learn row: the idea's name and line over its Rulebook diagram. */
export async function introduceIdea(ctx: AssistContext, level: Level): Promise<void> {
	const idea = ideaAt(level.id);
	if (!idea) return;
	await ctx.introduce({
		id: `idea.${idea}`,
		title: `rule.${idea}.name`,
		text: `rule.${idea}.text`,
		art: (scene, box) =>
			drawDiagram(scene, ruleDiagram(idea), ART_DIAGRAM, pieceStage(level.id)).setPosition(
				box.x + box.width / 2,
				box.y + box.height / 2,
			),
	});
}
