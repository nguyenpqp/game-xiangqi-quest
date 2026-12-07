import type { ViewRect } from '@zp/nibble/library/platform';
import { makeText } from '@zp/nibble/library/ui';
import { type GameObjects, type Input, type Scene, type Tweens } from 'phaser';
import { CHAPTERS, type Chapter, chapterOf, pieceStage, type Topic } from '../config';
import { t } from '../i18n';
import type { Kind, Piece } from '../logic/xiangqi';
import { bakePieces, pieceFrame } from '../view';
import { label } from './map-draw';
import { chapterOffset, focusOffset } from './map-layout';
import { inkRipple, pressSpring, wirePress } from './press-fx';

const DEPTH_CUTSCENE = 20;
const MS = { title: 500, pan: 1500, card: 1800, back: 600 } as const;
const CARD = { width: 580, height: 420, y: 40, fill: 0xf6ecd6, rim: 0x781e14 } as const;
const PIECE_SIZE = 120;
const TEXT_WIDTH = 500;
const INK = '#3b2416';
const RED = '#781e14';
/** Larger than any phone's view, so a tap anywhere skips. */
const SKIP_AREA = 4000;
const RIPPLE_RADIUS = 60;

/**
 * The scene after a boss: the camera pans up the mountain to the chapter it opens and a card shows what it teaches, then
 * it pans back. A tap anywhere skips to the end. The map drives the camera through `scrollTo`, so its culling stays right.
 */
export class BossCutscene {
	/** The index of the chapter the boss opens. */
	readonly opens: number;
	private readonly scene: Scene;
	private readonly root: GameObjects.Container;
	private readonly card: GameObjects.Container;
	private readonly scrollTo: (offset: number) => void;
	private readonly returnTo: number;
	private readonly done: () => void;
	private tween: Tweens.Tween | Tweens.TweenChain | null = null;
	private over = false;

	constructor(
		scene: Scene,
		boss: number,
		returnTo: number,
		scrollTo: (offset: number) => void,
		done: () => void,
	) {
		this.scene = scene;
		this.scrollTo = scrollTo;
		this.returnTo = returnTo;
		this.done = done;
		const skip = scene.add
			.zone(0, 0, SKIP_AREA, SKIP_AREA)
			.setName('map.cutscene.skip')
			.setInteractive();
		skip.on('pointerup', (p: Input.Pointer) => {
			// After the skip scrolls the camera back, so the ripple sits under the finger.
			this.finish();
			const at = scene.cameras.main.getWorldPoint(p.x, p.y);
			inkRipple(scene, at.x, at.y, RIPPLE_RADIUS, DEPTH_CUTSCENE + 1);
		});
		const title = label(scene, 0, -CARD.height / 2 - 70, t('cutscene.cleared'), 52);
		const next = chapterOf(boss + 1) as Chapter;
		this.opens = CHAPTERS.indexOf(next);
		this.card = drawCard(scene, next).setAlpha(0).setScale(0.9);
		const hint = label(scene, 0, CARD.y + CARD.height / 2 + 50, t('cutscene.skip'), 26);
		wirePress(scene, skip, pressSpring(scene, hint));
		this.root = scene.add.container(0, 0, [skip, title, this.card, hint]).setDepth(DEPTH_CUTSCENE);
		this.play(boss, next);
	}

	/** Keeps the overlay on the view's centre; the map calls it on every scroll. */
	follow(view: ViewRect): void {
		this.root.setPosition(view.x + view.width / 2, view.y + view.height / 2);
	}

	/** Pans from `boss` up to `next`, the chapter it opens. */
	private play(boss: number, next: Chapter): void {
		const from = focusOffset(boss);
		const camera = { offset: from };
		const pan = (to: number, duration: number, delay = 0) => ({
			targets: camera,
			offset: to,
			duration,
			delay,
			ease: 'Sine.InOut',
			onUpdate: () => this.scrollTo(camera.offset),
		});
		this.scrollTo(from);
		this.tween = this.scene.tweens.chain({
			tweens: [
				pan(chapterOffset(next), MS.pan, MS.title),
				{
					targets: this.card,
					alpha: 1,
					scale: 1,
					duration: 250,
					ease: 'Back.Out',
					hold: MS.card,
				},
				{ targets: this.card, alpha: 0, duration: 200 },
				pan(this.returnTo, MS.back),
			],
			onComplete: () => this.finish(),
		});
	}

	private finish(): void {
		if (this.over) return;
		this.over = true;
		this.tween?.stop();
		this.scrollTo(this.returnTo);
		this.root.destroy();
		this.done();
	}
}

const BLACK_GENERAL: Piece = { side: 'black', kind: 'general' };

/** A chapter that teaches no new piece: the card shows the piece of its first lesson with its title and line. */
const GOAL_TEXT = {
	check: { piece: BLACK_GENERAL, title: 'cutscene.check.title', line: 'cutscene.check' },
	mate1: { piece: BLACK_GENERAL, title: 'cutscene.mate.title', line: 'cutscene.mate1' },
	mate23: { piece: BLACK_GENERAL, title: 'cutscene.mate.title', line: 'cutscene.mate23' },
	opening: {
		piece: { side: 'red', kind: 'cannon' },
		title: 'cutscene.opening.title',
		line: 'cutscene.opening',
	},
	middle: {
		piece: { side: 'red', kind: 'horse' },
		title: 'cutscene.middle.title',
		line: 'cutscene.middle',
	},
	game: {
		piece: { side: 'red', kind: 'general' },
		title: 'cutscene.game.title',
		line: 'cutscene.game',
	},
} as const satisfies Record<Exclude<Topic, Kind>, { piece: Piece; title: string; line: string }>;

const hasGoalText = (topic: Topic): topic is keyof typeof GOAL_TEXT => topic in GOAL_TEXT;

function cardOf(topic: Topic): { piece: Piece; title: string; line: string } {
	if (hasGoalText(topic)) {
		const text = GOAL_TEXT[topic];
		return { piece: text.piece, title: t(text.title), line: t(text.line) };
	}
	return {
		piece: { side: 'red', kind: topic },
		title: t(`intro.${topic}.title`),
		line: t(`intro.${topic}.text`),
	};
}

/** The paper card: "Next to learn", the chapter's piece (or the black General), its name and rule. */
function drawCard(scene: Scene, chapter: Chapter): GameObjects.Container {
	const stage = pieceStage(chapter.first);
	bakePieces(scene, stage);
	const card = cardOf(chapter.topic);
	const paper = scene.add
		.rectangle(0, 0, CARD.width, CARD.height, CARD.fill)
		.setStrokeStyle(5, CARD.rim);
	const heading = makeText(scene, {
		x: 0,
		y: -CARD.height / 2 + 42,
		text: t('cutscene.next'),
		size: 30,
		color: RED,
	});
	const art = scene.add
		.image(0, -50, pieceFrame(card.piece, stage))
		.setDisplaySize(PIECE_SIZE, PIECE_SIZE);
	const name = makeText(scene, {
		x: 0,
		y: 60,
		text: card.title,
		size: 40,
		color: RED,
		maxWidth: TEXT_WIDTH,
	});
	const rule = makeText(scene, { x: 0, y: 110, text: card.line, size: 26, color: INK })
		.setWordWrapWidth(TEXT_WIDTH)
		.setOrigin(0.5, 0);
	return scene.add.container(0, CARD.y, [paper, heading, art, name, rule]);
}
