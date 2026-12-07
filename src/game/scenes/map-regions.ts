import { designView, safeInsets } from '@zp/nibble/library/platform';
import { makeText } from '@zp/nibble/library/ui';
import type { GameObjects, Scene } from 'phaser';
import { CHAPTER_SCENES, type Topic } from '../config';
import { t } from '../i18n';
import { MAP_BG_IMAGE, regionImage } from '../view';
import { ambienceKey } from './ambience-textures';
import { regionSpan, TITLE_SIZE, titleDepth, titleSpot, WORLD_HEIGHT } from './map-layout';
import { lantern, PAPER_INK, PAPER_RED, paperScroll, sway } from './map-paper';
import { STANDING_BOTTOM } from './map-standing';

export const MAP_DEPTH = {
	bg: 0,
	glint: 0.1,
	region: 0.2,
	mist: 0.5,
	path: 1,
	title: 1.5,
	node: 2,
	sky: 4,
} as const;
const BG_SCALE = 1.5;
const BG_BLEED = 400;
/** The region painting's top half hangs from its region's top, its bottom half stands on the region's bottom. */
const HALF = 0.5;
/** A bank of mist over each seam between two regions, wider than the frame so its ends never show. */
const SEAM_MIST = { count: 3, alpha: 0.75, scaleX: 2.4, scaleY: 1.4, spread: 220 } as const;
const TITLE_TEXT = { chapter: 22, name: 30 } as const;
/** How far below the scroll's paper the lanterns hang from the rods' ends. */
const LANTERN_DROP = 4;

/** A world-anchored part of the map that the map shows only near the view. */
export interface Block {
	readonly top: number;
	readonly bottom: number;
	readonly object: GameObjects.Components.Visible;
	/** On a chapter's title scroll: the chapter's index. */
	readonly titleOf?: number;
}

/** How the background tile is laid: its scale, its shown height, and its art's width. */
export interface BgTile {
	readonly scale: number;
	readonly tile: number;
	readonly width: number;
}

/** The map's own landscape, tiled up the whole world, and how it is laid for anything placed on it. */
export function drawBackground(scene: Scene): { blocks: Block[]; bg: BgTile } {
	const frame = scene.textures.getFrame(MAP_BG_IMAGE.key);
	const scale = Math.max(BG_SCALE, designView(scene).width / frame.width);
	const tile = frame.height * scale;
	const count = Math.ceil((WORLD_HEIGHT + BG_BLEED * 2) / tile);
	const blocks = Array.from({ length: count }, (_, i) => {
		const top = bgTop(i, tile);
		const object = scene.add
			.image(360, top, MAP_BG_IMAGE.key)
			.setOrigin(0.5, 0)
			.setScale(scale)
			.setDepth(MAP_DEPTH.bg);
		return { top, bottom: top + tile, object };
	});
	return { blocks, bg: { scale, tile, width: frame.width } };
}

const bgTop = (i: number, tile: number): number => -BG_BLEED + i * tile;

/** The world point of pixel `px`, `py` of the background tile that covers world row `y`. */
export function bgPoint(px: number, py: number, y: number, bg: BgTile): { x: number; y: number } {
	const row = Math.floor((y - bgTop(0, bg.tile)) / bg.tile);
	return { x: 360 + (px - bg.width / 2) * bg.scale, y: bgTop(row, bg.tile) + py * bg.scale };
}

/**
 * Each chapter's region: its painting's motifs laid over the landscape (the top half under its boss, the bottom half
 * at its start), a bank of mist over the seam below it, and its title scroll with two swaying lanterns.
 */
export function drawRegions(scene: Scene, bgScale: number): Block[] {
	// At full scroll the standing scroll covers the screen's top, which a tall screen shows above the design frame:
	// the top region's painting hangs below the scroll.
	const hang = Math.max(0, designView().y + safeInsets(scene).top + STANDING_BOTTOM);
	return CHAPTER_SCENES.flatMap((painting, i) => {
		const { top, bottom } = regionSpan(i);
		const key = regionImage(painting.image).key;
		const frame = scene.textures.getFrame(key);
		const cut = frame.height * HALF;
		const shown = cut * bgScale;
		// A cropped image keeps its full size, so each half is placed by the image's top, `cropY` rows above it.
		const band = (shownTop: number, cropY: number): Block => {
			const image = scene.add
				.image(360, shownTop - cropY * bgScale, key)
				.setOrigin(0.5, 0)
				.setScale(bgScale)
				.setCrop(0, cropY, frame.width, cut)
				.setDepth(MAP_DEPTH.region);
			return { top: shownTop, bottom: shownTop + shown, object: image };
		};
		const blocks = [
			band(top + (i === CHAPTER_SCENES.length - 1 ? hang : 0), 0),
			band(bottom - shown, cut),
		];
		if (i > 0) blocks.push(seamMist(scene, bottom));
		blocks.push(title(scene, i, painting.topic));
		return blocks;
	});
}

function seamMist(scene: Scene, y: number): Block {
	const box = scene.add.container(0, y).setDepth(MAP_DEPTH.mist);
	for (let k = 0; k < SEAM_MIST.count; k++) {
		const x = 360 + (k - 1) * SEAM_MIST.spread;
		box.add(
			scene.add
				.image(x, (k % 2) * 30 - 15, ambienceKey('mist'))
				.setAlpha(SEAM_MIST.alpha)
				.setScale(SEAM_MIST.scaleX, SEAM_MIST.scaleY),
		);
	}
	const reach = 96 * SEAM_MIST.scaleY;
	return { top: y - reach, bottom: y + reach, object: box };
}

/** "Chapter n" over the region's name, on a paper scroll, with a lantern hanging from each rod. */
function title(scene: Scene, index: number, topic: Topic): Block {
	const spot = titleSpot(index);
	const depth = titleDepth(index);
	const { width: w, height: h } = TITLE_SIZE;
	const paper = scene.add.image(0, 0, paperScroll(scene, w, h));
	const chapter = makeText(scene, {
		x: 0,
		y: -h * 0.2,
		text: t('map.chapter', { n: index + 1 }),
		size: TITLE_TEXT.chapter,
		color: PAPER_RED,
	});
	const name = makeText(scene, {
		x: 0,
		y: h * 0.14,
		text: t(`map.region.${topic}`),
		size: TITLE_TEXT.name,
		color: PAPER_INK,
		maxWidth: w - 40,
	});
	const lanterns = [-1, 1].map((side) => {
		const hung = lantern(scene, side * (w / 2 + 7), h / 2 + LANTERN_DROP);
		sway(scene, hung, 6, side > 0 ? 400 : 0);
		return hung;
	});
	const box = scene.add
		.container(spot.x, spot.y, [...lanterns, paper, chapter, name])
		.setScale(depth)
		.setDepth(MAP_DEPTH.title);
	const reach = h * depth;
	return { top: spot.y - reach, bottom: spot.y + reach, object: box, titleOf: index };
}
