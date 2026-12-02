import { designView } from '@zp/nibble/library/platform';
import { makeText } from '@zp/nibble/library/ui';
import { type GameObjects, type Scene } from 'phaser';
import { isBoss, SAGA_SIZE } from '../config';
import { t } from '../i18n';
import { MAP_BG_IMAGE } from '../view';
import {
	depthOf,
	ENDLESS_NODE,
	nodePoint,
	nodeSize,
	type Point,
	segmentIds,
	stonesAfter,
	WELCOME_NODE,
	WORLD_HEIGHT,
} from './map-layout';
import { pressableStone, type StoneTap } from './map-stone';

const NODE = 'ui/map-node';
const NODE_LOCKED = 'ui/map-node-locked';
const BOSS = 'ui/map-node-boss';
const BOSS_LOCKED = 'ui/map-node-boss-locked';
const NODE_SHADOW = 'ui/map-node-shadow';
const NODE_GLOW = 'ui/map-node-glow';
const STAR = 'ui/star';
const STONE = (variant: number) => `ui/map-path-stone-${variant}`;

const DEPTH = { bg: 0, path: 1, node: 2 } as const;
const BG_SCALE = 1.5;
const BG_BLEED = 400;
const STONE_SCALE = 0.85;
const STAR_SIZE = 28;
const STAR_GAP = 29;
const STAR_OFF = { tint: 0x5c4a3a, alpha: 0.7 };
const STARS_PER_LEVEL = 3;
/** How much a far node fades into the haze: alpha is 1 at depth 1 and `1 - HAZE * (1 - depth)` beyond. */
const HAZE = 0.5;
/** Where the number sits on the stone's top face, as a share of the art's height above its centre. */
const FACE_TOP = { stone: 0.13, boss: 0.2 } as const;
/** Where the stone meets the ground, as a share of the art's height below its centre: its shadow and its squash. */
const GROUND = 0.32;
const NUMBER_COLOR = { open: '#781e14', locked: '#8c8273' } as const;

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
		if (id > SAGA_SIZE) continue;
		for (const s of stonesAfter(id)) {
			const stone = scene.add.image(s.x, s.y, STONE(s.variant)).setOrigin(0.5, 0.6);
			box.add(stone.setScale(s.scale * STONE_SCALE).setAlpha(haze(s.scale)));
		}
	}
	return box;
}

/** A node as the walk needs it: its root, scaled to its depth, and the point on its back edge where the marker stands. */
export interface MapNode {
	readonly root: GameObjects.Container;
	readonly stand: Point;
}

export function drawNodes(
	scene: Scene,
	segment: number,
	progress: MapProgress,
	here: number,
	onTap: (id: number, tap: StoneTap) => void,
): { box: GameObjects.Container; nodes: Map<number, MapNode> } {
	const box = scene.add.container(0, 0).setDepth(DEPTH.node);
	const nodes = new Map<number, MapNode>();
	const labels: GameObjects.Text[] = [];
	// Top to bottom, so a nearer node draws over a farther one.
	for (const id of segmentIds(segment).reverse()) {
		const { x, y } = nodePoint(id);
		const depth = depthOf(id);
		const big = isBoss(id) || id === ENDLESS_NODE;
		const open = id <= progress.next;
		const width = nodeSize(id);
		const root = scene.add.container(x, y).setScale(depth).setAlpha(haze(depth));
		const face = scene.add.image(
			0,
			0,
			big ? (open ? BOSS : BOSS_LOCKED) : open ? NODE : NODE_LOCKED,
		);
		face.setScale(width / face.width);
		const height = face.displayHeight;
		root.add(
			scene.add.image(0, height * GROUND, NODE_SHADOW).setDisplaySize(width * 1.05, width * 0.36),
		);
		if (id === here) root.add(glow(scene, width));
		const faceY = -height * (big ? FACE_TOP.boss : FACE_TOP.stone);
		const marks =
			id === WELCOME_NODE
				? [welcomeScroll(scene, faceY, width)]
				: id <= SAGA_SIZE
					? levelMarks(scene, id, faceY, height, width, open ? progress.stars(id) : -1)
					: [];
		const name = id === ENDLESS_NODE ? 'map.endless' : `map.level.${id}`;
		pressableStone(scene, root, [face, ...marks], height * GROUND, name, (tap) => onTap(id, tap));
		box.add(root);
		const top = y - (height / 2) * depth;
		if (id === ENDLESS_NODE) labels.push(label(scene, x, top - 22, t('map.endless'), 34));
		else if (isBoss(id)) labels.push(label(scene, x, top - 14, t('map.boss'), 28));
		nodes.set(id, { root, stand: { x, y: top + 10 * depth } });
	}
	// After every node, so a neighbouring node never covers a label.
	box.add(labels);
	return { box, nodes };
}

function haze(depth: number): number {
	return 1 - HAZE * (1 - depth);
}

/** A soft light under the node to play next, breathing. */
function glow(scene: Scene, width: number): GameObjects.Image {
	const image = scene.add.image(0, 0, NODE_GLOW).setDisplaySize(width * 1.5, width * 0.9);
	scene.tweens.add({
		targets: image,
		alpha: 0.55,
		duration: 900,
		yoyo: true,
		repeat: -1,
		ease: 'Sine.InOut',
	});
	return image;
}

export function label(
	scene: Scene,
	x: number,
	y: number,
	text: string,
	size: number,
): GameObjects.Text {
	return makeText(scene, {
		x,
		y,
		text,
		size,
		color: '#fff4d6',
		outline: { color: '#781e14', px: 4 },
	});
}

/** The welcome's mark in place of a number: a small hanging scroll of red-framed paper between two wooden rods. */
function welcomeScroll(scene: Scene, y: number, width: number): GameObjects.Graphics {
	const w = width * 0.3;
	const h = w * 1.15;
	const rod = w * 0.14;
	const g = scene.add.graphics({ x: 0, y });
	g.fillStyle(0xfff4dc).fillRect(-w / 2, -h / 2, w, h);
	g.lineStyle(3, 0xb2181e).strokeRect(-w / 2 + 4, -h / 2 + 4, w - 8, h - 8);
	g.lineStyle(3, 0x3b2614);
	for (const line of [-0.2, 0, 0.2]) g.lineBetween(-w * 0.22, h * line, w * 0.22, h * line);
	g.fillStyle(0x7a4a24);
	for (const end of [-1, 1])
		g.fillRoundedRect(-w * 0.62, (end * h) / 2 - rod / 2, w * 1.24, rod, rod / 2);
	return g;
}

/** The number painted on the stone, and the stars under it; `stars` is -1 on a locked node. */
function levelMarks(
	scene: Scene,
	id: number,
	faceY: number,
	height: number,
	width: number,
	stars: number,
): GameObjects.GameObject[] {
	const number = makeText(scene, {
		x: 0,
		y: faceY,
		text: String(id),
		size: Math.round(width * 0.3),
		color: stars < 0 ? NUMBER_COLOR.locked : NUMBER_COLOR.open,
		outline: { color: '#fff0d2', px: 3 },
	});
	if (stars <= 0) return [number];
	const slots = Array.from({ length: STARS_PER_LEVEL }, (_, i) => {
		const star = scene.add
			.image((i - 1) * STAR_GAP, height * 0.45, STAR)
			.setDisplaySize(STAR_SIZE, STAR_SIZE);
		return i < stars ? star : star.setTint(STAR_OFF.tint).setAlpha(STAR_OFF.alpha);
	});
	return [number, ...slots];
}
