import { designView } from '@zp/nibble/library/platform';
import { makeText } from '@zp/nibble/library/ui';
import { type GameObjects, type Scene } from 'phaser';
import { t } from '../i18n';
import { MAP_BG_IMAGE } from '../view';
import {
	ENDLESS_NODE,
	isBoss,
	NODE_SIZE,
	nodePoint,
	nodeSize,
	SAGA_COUNT,
	segmentIds,
	stonesAfter,
	WORLD_HEIGHT,
} from './map-layout';

const NODE = 'ui/map-node';
const NODE_LOCKED = 'ui/map-node-locked';
const NODE_SHADOW = 'ui/map-node-shadow';
const STAR = 'ui/star';
const STONE = (variant: number) => `ui/map-path-stone-${variant}`;

const DEPTH = { bg: 0, path: 1, node: 2 } as const;
const BG_SCALE = 1.5;
const BG_BLEED = 400;
const STONE_SCALE = 0.95;
const STAR_SIZE = 30;
const STAR_GAP = 33;
const STAR_OFF = { tint: 0x5c4a3a, alpha: 0.7 };
const STARS_PER_LEVEL = 3;

export interface MapProgress {
	readonly next: number;
	stars(level: number): number;
}

export interface Block {
	readonly top: number;
	readonly bottom: number;
	readonly object: GameObjects.Container | GameObjects.Image;
}

export function drawBackground(scene: Scene): Block[] {
	const frame = scene.textures.getFrame(MAP_BG_IMAGE.key);
	const scale = Math.max(BG_SCALE, designView(scene).width / frame.width);
	const tile = frame.height * scale;
	const count = Math.ceil((WORLD_HEIGHT + BG_BLEED * 2) / tile);
	return Array.from({ length: count }, (_, i) => {
		const top = -BG_BLEED + i * tile;
		const object = scene.add
			.image(360, top, MAP_BG_IMAGE.key)
			.setOrigin(0.5, 0)
			.setScale(scale)
			.setDepth(DEPTH.bg);
		return { top, bottom: top + tile, object };
	});
}

export function drawPath(scene: Scene, segment: number): GameObjects.Container {
	const box = scene.add.container(0, 0).setDepth(DEPTH.path);
	for (const id of segmentIds(segment)) {
		if (id > SAGA_COUNT) continue;
		for (const s of stonesAfter(id)) {
			const stone = scene.add.image(s.x, s.y, STONE(s.variant)).setOrigin(0.5, 0.6);
			box.add(stone.setScale(s.scale * STONE_SCALE));
		}
	}
	return box;
}

export function drawNodes(
	scene: Scene,
	segment: number,
	progress: MapProgress,
	onTap: (id: number, node: GameObjects.Image) => void,
): GameObjects.Container {
	const box = scene.add.container(0, 0).setDepth(DEPTH.node);
	const labels: GameObjects.Text[] = [];
	for (const id of segmentIds(segment)) {
		const open = id <= progress.next;
		const { x, y } = nodePoint(id);
		const size = nodeSize(id);
		const grow = size / NODE_SIZE;
		box.add(scene.add.image(x, y + size / 2 - 8, NODE_SHADOW).setScale(grow));
		const node = scene.add
			.image(x, y, open ? NODE : NODE_LOCKED)
			.setDisplaySize(size, size)
			.setName(id === ENDLESS_NODE ? 'map.endless' : `map.level.${id}`)
			.setInteractive();
		node.on('pointerup', () => onTap(id, node));
		box.add(node);
		if (id === ENDLESS_NODE) labels.push(label(scene, x, y - size / 2 - 22, t('map.endless'), 34));
		else if (isBoss(id)) labels.push(label(scene, x, y - size / 2 - 16, t('map.boss'), 28));
		if (open && id <= SAGA_COUNT) box.add(levelMarks(scene, id, x, y, size, progress.stars(id)));
	}
	// After every node, so a neighbouring node never covers a label.
	box.add(labels);
	return box;
}

function label(scene: Scene, x: number, y: number, text: string, size: number): GameObjects.Text {
	return makeText(scene, {
		x,
		y,
		text,
		size,
		color: '#fff4d6',
		outline: { color: '#781e14', px: 4 },
	});
}

function levelMarks(
	scene: Scene,
	id: number,
	x: number,
	y: number,
	size: number,
	stars: number,
): GameObjects.GameObject[] {
	const number = makeText(scene, {
		x,
		y: y - 4,
		text: String(id),
		size: Math.round(size * 0.37),
		color: '#781e14',
		outline: { color: '#fff0d2', px: 3 },
	});
	if (stars === 0) return [number];
	const slots = Array.from({ length: STARS_PER_LEVEL }, (_, i) => {
		const star = scene.add
			.image(x + (i - 1) * STAR_GAP, y + size / 2 - 4, STAR)
			.setDisplaySize(STAR_SIZE, STAR_SIZE);
		return i < stars ? star : star.setTint(STAR_OFF.tint).setAlpha(STAR_OFF.alpha);
	});
	return [number, ...slots];
}
