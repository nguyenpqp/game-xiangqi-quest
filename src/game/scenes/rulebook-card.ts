import { makeText } from '@zp/nibble/library/ui';
import type { GameObjects, Scene } from 'phaser';
import { CHAPTERS, type Chapter, learnChapterOf, type Rule, ruleDiagram } from '../config';
import { t } from '../i18n';
import { PAPER, PAPER_INK, PAPER_RED, RED } from './map-paper';
import { drawDiagram } from './rule-diagram';

const CARD_WIDTH = 680;
const LEARNED_HEIGHT = 236;
const LOCKED_HEIGHT = 96;
const HEADER_HEIGHT = 72;
const DIAGRAM = 208;
const PAD = 14;
const LOCKED_PAPER = 0xd8cfbf;
const LOCKED_INK = '#7d7365';
const MUTED_INK = '#8a6a4a';

/** One row of the Rulebook: what it draws, how tall it is, and for a card, its look and the area a tap lands on. */
export interface BookRow {
	readonly object: GameObjects.Container;
	readonly height: number;
	readonly card: { readonly look: GameObjects.Container; readonly hit: GameObjects.Zone } | null;
}

/** A chapter's heading: its number and region name. */
export function chapterHeading(scene: Scene, chapter: Chapter): BookRow {
	const n = CHAPTERS.indexOf(chapter) + 1;
	return heading(
		scene,
		t('map.standing.chapter', { n, name: t(`map.region.${chapter.topic}`) }),
		28,
	);
}

/** The heading over the ideas: good ways to play, after the rules of the game. */
export const ideasHeading = (scene: Scene): BookRow => heading(scene, t('rulebook.ideas'), 34);

function heading(scene: Scene, label: string, size: number): BookRow {
	const text = makeText(scene, {
		text: label,
		size,
		color: PAPER_RED,
		maxWidth: CARD_WIDTH,
	});
	const line = scene.add
		.rectangle(0, HEADER_HEIGHT / 2 - 10, CARD_WIDTH, 2, RED, 0.5)
		.setOrigin(0.5);
	return { object: scene.add.container(0, 0, [text, line]), height: HEADER_HEIGHT, card: null };
}

/** A learned rule: its diagram, name, one line about it, and the level a tap replays. */
export function learnedCard(scene: Scene, rule: Rule, level: number): BookRow {
	const w = CARD_WIDTH;
	const h = LEARNED_HEIGHT;
	const bg = scene.add.graphics();
	bg.fillStyle(PAPER).fillRoundedRect(-w / 2, -h / 2, w, h, 14);
	bg.lineStyle(3, RED, 0.8).strokeRoundedRect(-w / 2, -h / 2, w, h, 14);
	const diagram = drawDiagram(scene, ruleDiagram(rule.id), DIAGRAM);
	diagram.setPosition(-w / 2 + PAD + DIAGRAM / 2, 0);
	const left = -w / 2 + PAD * 2 + DIAGRAM + 6;
	const textWidth = w / 2 - left - PAD * 2;
	const name = makeText(scene, {
		x: left,
		y: -h / 2 + PAD + 4,
		text: t(`rule.${rule.id}.name`),
		size: 28,
		color: PAPER_RED,
		originX: 0,
		originY: 0,
		maxWidth: textWidth,
	});
	const line = makeText(scene, {
		x: left,
		y: name.y + 44,
		text: t(`rule.${rule.id}.text`),
		size: 23,
		color: PAPER_INK,
		originX: 0,
		originY: 0,
	})
		.setWordWrapWidth(textWidth)
		.setAlign('left');
	const replay = makeText(scene, {
		x: left,
		y: h / 2 - PAD - 4,
		text: t('rulebook.replay', { n: level }),
		size: 19,
		color: MUTED_INK,
		originX: 0,
		originY: 1,
		maxWidth: textWidth,
	});
	return card(scene, rule, h, [bg, diagram, name, line, replay]);
}

/** A rule not learned yet: greyed, with the chapter that teaches it. */
export function lockedCard(scene: Scene, rule: Rule): BookRow {
	const w = CARD_WIDTH;
	const h = LOCKED_HEIGHT;
	const bg = scene.add.graphics();
	bg.fillStyle(LOCKED_PAPER, 0.9).fillRoundedRect(-w / 2, -h / 2, w, h, 14);
	const lock = padlock(scene, -w / 2 + PAD + 30, 0);
	const left = -w / 2 + PAD * 2 + 60;
	const name = makeText(scene, {
		x: left,
		y: -12,
		text: t(`rule.${rule.id}.name`),
		size: 25,
		color: LOCKED_INK,
		originX: 0,
		maxWidth: w / 2 - left - PAD,
	});
	const n = CHAPTERS.indexOf(learnChapterOf(rule)) + 1;
	const where = makeText(scene, {
		x: left,
		y: 22,
		text: t('rulebook.locked', { n }),
		size: 20,
		color: LOCKED_INK,
		originX: 0,
		maxWidth: w / 2 - left - PAD,
	});
	return card(scene, rule, h, [bg, lock, name, where]);
}

function card(scene: Scene, rule: Rule, height: number, parts: GameObjects.GameObject[]): BookRow {
	const hit = scene.add
		.zone(0, 0, CARD_WIDTH, height)
		.setName(`rulebook.rule.${rule.id}`)
		.setInteractive();
	// The tap area stays out of the look, so the press spring never shrinks it under the finger.
	const look = scene.add.container(0, 0, parts);
	return { object: scene.add.container(0, 0, [look, hit]), height, card: { look, hit } };
}

function padlock(scene: Scene, x: number, y: number): GameObjects.Graphics {
	const g = scene.add.graphics({ x, y });
	g.lineStyle(5, 0x7d7365).strokeCircle(0, -8, 11);
	g.fillStyle(0x7d7365).fillRoundedRect(-16, -6, 32, 26, 5);
	g.fillStyle(LOCKED_PAPER).fillCircle(0, 5, 4);
	return g;
}
