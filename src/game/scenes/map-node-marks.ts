import type { GameObjects, Scene } from 'phaser';
import { isBoss } from '../config';
import { FX_SEAL } from '../view';
import { ambienceKey } from './ambience-textures';
import { pennant } from './goal-flag';
import { ENDLESS_NODE } from './map-layout';

const NODE = 'ui/map-node';
const NODE_LOCKED = 'ui/map-node-locked';
const DAIS = 'ui/map-node-boss';
const DAIS_LOCKED = 'ui/map-node-boss-locked';
const GATE = 'ui/map-gate';
const GATE_LOCKED = 'ui/map-gate-locked';
/**
 * How each kind of node draws: a level's stone, a boss's city gate, the Endless dais. As shares of the art's height
 * below its centre: `face`, where the number sits; `ground`, where it meets the ground (its shadow and its squash);
 * `stand`, where the marker stands (a stone's back edge, the gate's battlements); `lit`, where the next level's glow
 * and halo sit (a gate's foot). `flag`: a red flag flies from its roof.
 */
const KINDS = {
	stone: {
		open: NODE,
		locked: NODE_LOCKED,
		face: -0.13,
		ground: 0.32,
		stand: -0.35,
		lit: 0,
		flag: false,
	},
	gate: {
		open: GATE,
		locked: GATE_LOCKED,
		face: 0.3,
		ground: 0.5,
		stand: -0.02,
		lit: 0.4,
		flag: true,
	},
	dais: {
		open: DAIS,
		locked: DAIS_LOCKED,
		face: -0.2,
		ground: 0.32,
		stand: -0.41,
		lit: 0,
		flag: false,
	},
} as const;
export const kindOf = (id: number) =>
	isBoss(id) ? KINDS.gate : id === ENDLESS_NODE ? KINDS.dais : KINDS.stone;

/** The flag flies from the upper roof's right eave, as shares of the gate's width and height from its centre. */
const FLAG = { x: 0.3, y: -0.35, size: 40 } as const;
const SEAL = { size: 0.25, x: 0.34, y: -0.08, angle: -12 } as const;
const HALO = { color: 0xffd76a, grow: 1.5, ms: 1300 } as const;
const MIST = { alpha: 0.7, width: 1.9, height: 1.0 } as const;

/** The red flag on a boss gate's roof; a locked gate's flag is faded like the gate. */
export function gateFlag(
	scene: Scene,
	width: number,
	height: number,
	open: boolean,
): GameObjects.Container {
	const flag = pennant(scene, FLAG.size).setPosition(width * FLAG.x, height * FLAG.y);
	return open ? flag : flag.setAlpha(0.6);
}

/** The small red seal stamped on a cleared level's stone, beside its number. */
export function clearedSeal(scene: Scene, width: number, faceY: number): GameObjects.Image {
	return scene.add
		.image(width * SEAL.x, faceY + width * SEAL.y, FX_SEAL)
		.setDisplaySize(width * SEAL.size, width * SEAL.size)
		.setAngle(SEAL.angle);
}

/** A gold ring that keeps swelling out of the next level's stone and fading, under the glow. */
export function halo(scene: Scene, width: number): GameObjects.Graphics {
	const ring = scene.add.graphics();
	ring.lineStyle(7, HALO.color, 1).strokeEllipse(0, 0, width * 1.05, width * 0.55);
	scene.tweens.add({
		targets: ring,
		scale: { from: 0.85, to: HALO.grow },
		alpha: { from: 0.9, to: 0 },
		duration: HALO.ms,
		repeat: -1,
		ease: 'Sine.Out',
	});
	return ring;
}

/** A wisp of mist over a locked level, softening it into the distance. */
export function lockedMist(scene: Scene, width: number): GameObjects.Image {
	const wisp = scene.add.image(0, 0, ambienceKey('mist')).setAlpha(MIST.alpha);
	return wisp.setDisplaySize(width * MIST.width, width * MIST.height);
}
