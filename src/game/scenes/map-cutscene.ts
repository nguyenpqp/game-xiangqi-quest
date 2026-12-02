import type { ViewRect } from '@zp/nibble/library/platform';
import { makeText } from '@zp/nibble/library/ui';
import { type GameObjects, type Input, type Scene, type Tweens } from 'phaser';
import { type PieceStage, pieceStage } from '../config';
import { t } from '../i18n';
import { bakePieces, pieceFrame } from '../view';
import { label } from './map-draw';
import { type Lesson, lessonAfter } from './map-journey';
import { focusOffset } from './map-layout';
import { inkRipple, pressSpring, wirePress } from './press-fx';

const DEPTH_CUTSCENE = 20;
/** The stage ahead: the pan ends on the node `AHEAD` levels after the boss. */
const AHEAD = 10;
const MS = { title: 500, pan: 1500, card: 1800, back: 600 } as const;
const CARD = { width: 580, height: 420, y: 40, fill: 0xf6ecd6, rim: 0x781e14 } as const;
const PIECE_SIZE = { one: 120, many: 96 } as const;
const PIECE_GAP = 14;
const TEXT_WIDTH = 500;
const INK = '#3b2416';
const RED = '#781e14';
/** Larger than any phone's view, so a tap anywhere skips. */
const SKIP_AREA = 4000;
const RIPPLE_RADIUS = 60;

/**
 * The scene after a boss: the camera pans up the mountain to the next stage and a card shows what it teaches, then it
 * pans back. A tap anywhere skips to the end. The map drives the camera through `scrollTo`, so its culling stays right.
 */
export class BossCutscene {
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
			// The skip scrolls the camera back, so the ripple keeps its place on the screen, not in the world.
			const camera = scene.cameras.main;
			const onScreen = p.worldY - camera.scrollY;
			this.finish();
			inkRipple(scene, p.worldX, camera.scrollY + onScreen, RIPPLE_RADIUS, DEPTH_CUTSCENE + 1);
		});
		const title = label(scene, 0, -CARD.height / 2 - 70, t('cutscene.cleared'), 52);
		this.card = drawCard(scene, boss).setAlpha(0).setScale(0.9);
		const hint = label(scene, 0, CARD.y + CARD.height / 2 + 50, t('cutscene.skip'), 26);
		wirePress(scene, skip, pressSpring(scene, hint));
		this.root = scene.add.container(0, 0, [skip, title, this.card, hint]).setDepth(DEPTH_CUTSCENE);
		this.play(boss);
	}

	/** Keeps the overlay on the view's centre; the map calls it on every scroll. */
	follow(view: ViewRect): void {
		this.root.setPosition(view.x + view.width / 2, view.y + view.height / 2);
	}

	private play(boss: number): void {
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
				pan(focusOffset(boss + AHEAD), MS.pan, MS.title),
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

/** The paper card: "Next to learn", the pieces of the next stage (or the mate stage's line), their names and rule. */
function drawCard(scene: Scene, boss: number): GameObjects.Container {
	const lesson = lessonAfter(boss);
	const stage = pieceStage(boss + 1);
	bakePieces(scene, stage);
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
	const art = pieces(scene, lesson, stage).map((image) => image.setY(-50));
	const name = makeText(scene, {
		x: 0,
		y: 60,
		text: lessonTitle(lesson),
		size: 40,
		color: RED,
		maxWidth: TEXT_WIDTH,
	});
	const rule = makeText(scene, { x: 0, y: 110, text: lessonText(lesson), size: 26, color: INK })
		.setWordWrapWidth(TEXT_WIDTH)
		.setOrigin(0.5, 0);
	return scene.add.container(0, CARD.y, [paper, heading, ...art, name, rule]);
}

function pieces(scene: Scene, lesson: Lesson, stage: PieceStage): GameObjects.Image[] {
	const shown = lesson.kinds.length > 0 ? lesson.kinds : (['general'] as const);
	const side = lesson.kinds.length > 0 ? 'red' : 'black';
	const size = shown.length > 1 ? PIECE_SIZE.many : PIECE_SIZE.one;
	const span = shown.length * size + (shown.length - 1) * PIECE_GAP;
	return shown.map((kind, i) =>
		scene.add
			.image(-span / 2 + size / 2 + i * (size + PIECE_GAP), 0, pieceFrame({ side, kind }, stage))
			.setDisplaySize(size, size),
	);
}

function lessonTitle(lesson: Lesson): string {
	if (lesson.kinds.length === 0) return t('cutscene.mate.title');
	return lesson.kinds.map((kind) => t(`intro.${kind}.title`)).join(' · ');
}

function lessonText(lesson: Lesson): string {
	if (lesson.line) return t(lesson.line);
	const [only, ...rest] = lesson.kinds;
	return only && rest.length === 0 ? t(`intro.${only}.text`) : t('cutscene.army');
}
