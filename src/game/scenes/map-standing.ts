import type { ViewRect } from '@zp/nibble/library/platform';
import { makeText } from '@zp/nibble/library/ui';
import type { GameObjects, Scene } from 'phaser';
import { CHAPTERS, type Chapter, SAGA_STARS, type SagaStanding } from '../config';
import { t } from '../i18n';
import { PAPER_INK, PAPER_RED, paperScroll } from './map-paper';
import { lineCentre } from './standing-line';

/** Between the Home and Settings buttons, with a little air on each side. */
const SIZE = { width: 440, height: 92 } as const;
const DEPTH = 10;
/** Room between the safe area's top and the scroll's rods. */
const TOP_GAP = 8;
/** The rods stand this much above and below the paper. */
const ROD_OVER = 8;
const STAR = 'ui/star';
const STAR_SIZE = 30;
/** How far below the safe area's top the scroll and its rods reach. */
export const STANDING_BOTTOM = TOP_GAP + ROD_OVER * 2 + SIZE.height;
/** Air between the star count and the Boss line. */
const BOSS_GAP = 16;

/**
 * The scroll pinned at the top of the map: the chapter of the next level and its place, then the stars won so far and
 * how many levels are left before the chapter's Boss.
 */
export function drawStanding(scene: Scene, standing: SagaStanding): GameObjects.Container {
	const { width: w, height: h } = SIZE;
	// Interactive, so a tap on the scroll never reaches a node scrolled under it.
	const paper = scene.add
		.image(0, 0, paperScroll(scene, w, h))
		.setName('map.standing')
		.setInteractive();
	const { chapter } = standing;
	const heading = makeText(scene, {
		x: 0,
		y: -h * 0.19,
		text:
			chapter === null
				? t('map.endless')
				: t('map.standing.chapter', {
						n: chapter + 1,
						name: t(`map.region.${(CHAPTERS[chapter] as Chapter).topic}`),
					}),
		size: 28,
		color: PAPER_RED,
		maxWidth: w - 50,
	});
	const stars = makeText(scene, {
		x: 0,
		y: h * 0.2,
		text: t('map.stars', { count: standing.stars, max: SAGA_STARS }),
		size: 24,
		color: PAPER_INK,
	}).setOrigin(0, 0.5);
	const star = scene.add.image(0, h * 0.2, STAR).setDisplaySize(STAR_SIZE, STAR_SIZE);
	const parts: GameObjects.GameObject[] = [paper, heading, star, stars];
	// Alone in Endless, the star count is centred; else it sits left of the Boss line.
	const left = standing.toBoss === null ? -stars.displayWidth / 2 : w * -0.36;
	star.setX(left);
	stars.setX(left + STAR_SIZE / 2 + 4);
	if (standing.toBoss !== null) {
		const from = stars.x + stars.displayWidth + BOSS_GAP;
		const right = w * 0.46;
		const boss = makeText(scene, {
			x: 0,
			y: h * 0.2,
			text:
				standing.toBoss === 0
					? t('map.standing.bossNext')
					: t('map.standing.toBoss', { count: standing.toBoss }),
			size: 24,
			color: PAPER_INK,
			maxWidth: Math.min(w * 0.58, right - from),
		});
		boss.setX(lineCentre(boss.displayWidth, w * 0.17, from, right));
		parts.push(boss);
	}
	return scene.add.container(0, 0, parts).setDepth(DEPTH);
}

/** Pins the scroll to the top centre of the safe area, between the buttons; the map calls it on every scroll. */
export function placeStanding(scroll: GameObjects.Container, safe: ViewRect): void {
	scroll.setPosition(safe.x + safe.width / 2, safe.y + TOP_GAP + ROD_OVER + SIZE.height / 2);
}
