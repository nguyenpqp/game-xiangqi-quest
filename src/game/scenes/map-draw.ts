import { makeText } from '@zp/nibble/library/ui';
import { type GameObjects, type Scene } from 'phaser';
import { SAGA_SIZE, STARS_PER_LEVEL } from '../config';
import { t } from '../i18n';
import {
	depthOf,
	ENDLESS_NODE,
	nodePoint,
	nodeSize,
	type Point,
	segmentIds,
	stonesAfter,
	WELCOME_NODE,
} from './map-layout';
import { clearedSeal, gateFlag, halo, kindOf, lockedMist } from './map-node-marks';
import { rolledScroll } from './map-paper';
import { MAP_DEPTH } from './map-regions';
import { pressableStone, type StoneTap } from './map-stone';

const NODE_SHADOW = 'ui/map-node-shadow';
const NODE_GLOW = 'ui/map-node-glow';
const STAR = 'ui/star';
const STONE = (variant: number) => `ui/map-path-stone-${variant}`;

const STONE_SCALE = 0.85;
const STAR_SIZE = 28;
const STAR_GAP = 29;
/** The stars' row under a node's centre, as a share of its height. */
const STAR_ROW = 0.45;
const STAR_OFF = { tint: 0x5c4a3a, alpha: 0.7 };
/** Text sizes of the labels under a node, and the air above the "Continue" one. */
const LABEL = { endless: 34, resume: 26, gap: 4 } as const;
/** How much a far node fades into the haze: alpha is 1 at depth 1 and `1 - HAZE * (1 - depth)` beyond. */
const HAZE = 0.5;
const NUMBER_COLOR = { open: '#781e14', locked: '#8c8273' } as const;

export interface MapProgress {
	readonly next: number;
	stars(level: number): number;
	/** The node whose tap goes on with a kept full game (`resumeNode`); null when none. */
	readonly resume: number | null;
}

export function drawPath(scene: Scene, segment: number): GameObjects.Container {
	const box = scene.add.container(0, 0).setDepth(MAP_DEPTH.path);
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
	const box = scene.add.container(0, 0).setDepth(MAP_DEPTH.node);
	const nodes = new Map<number, MapNode>();
	const labels: GameObjects.Text[] = [];
	// Top to bottom, so a nearer node draws over a farther one.
	for (const id of segmentIds(segment).reverse()) {
		const { x, y } = nodePoint(id);
		const depth = depthOf(id);
		const kind = kindOf(id);
		const open = id <= progress.next;
		const width = nodeSize(id);
		const root = scene.add.container(x, y).setScale(depth).setAlpha(haze(depth));
		const face = scene.add.image(0, 0, open ? kind.open : kind.locked);
		face.setScale(width / face.width);
		const height = face.displayHeight;
		const ground = height * kind.ground;
		root.add(scene.add.image(0, ground, NODE_SHADOW).setDisplaySize(width * 1.05, width * 0.36));
		const lit = height * kind.lit;
		if (id === here) root.add([glow(scene, width).setY(lit), halo(scene, width).setY(lit)]);
		const faceY = height * kind.face;
		const marks =
			id === WELCOME_NODE
				? [welcomeScroll(scene, faceY, width)]
				: id <= SAGA_SIZE
					? levelMarks(scene, id, faceY, height, width, open ? progress.stars(id) : -1)
					: [];
		const name = id === ENDLESS_NODE ? 'map.endless' : `map.level.${id}`;
		pressableStone(scene, root, [face, ...marks], ground, name, (tap) => onTap(id, tap));
		if (kind.flag) root.add(gateFlag(scene, width, height, open));
		if (!open) root.add(lockedMist(scene, width));
		box.add(root);
		// Labels go under the node: the marker stands on its back edge, over anything above it.
		const endless = id === ENDLESS_NODE;
		const under = y + (endless ? ground : height * STAR_ROW + STAR_SIZE / 2) * depth;
		if (endless)
			labels.push(label(scene, x, under + LABEL.endless / 2, t('map.endless'), LABEL.endless));
		if (id === progress.resume) {
			const top = under + (endless ? LABEL.endless : 0) + LABEL.gap;
			labels.push(label(scene, x, top + LABEL.resume / 2, t('map.continue'), LABEL.resume));
		}
		nodes.set(id, { root, stand: { x, y: y + height * kind.stand * depth } });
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

/** The welcome's mark in place of a number: a rolled paper scroll tied with a red ribbon, a little askew. */
function welcomeScroll(scene: Scene, y: number, width: number): GameObjects.Image {
	const scroll = rolledScroll(scene, 0, y);
	return scroll.setScale((width * 0.8) / scroll.width).setAngle(-8);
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
	const seal = clearedSeal(scene, width, faceY);
	const slots = Array.from({ length: STARS_PER_LEVEL }, (_, i) => {
		const star = scene.add
			.image((i - 1) * STAR_GAP, height * STAR_ROW, STAR)
			.setDisplaySize(STAR_SIZE, STAR_SIZE);
		return i < stars ? star : star.setTint(STAR_OFF.tint).setAlpha(STAR_OFF.alpha);
	});
	return [number, seal, ...slots];
}
