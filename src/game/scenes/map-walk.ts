import { type GameObjects, type Scene } from 'phaser';
import { pieceStage } from '../config';
import { bakePieces, pieceFrame, playSfx, SFX } from '../view';
import type { MapNode } from './map-draw';
import { depthOf, ENDLESS_NODE, nodePoint } from './map-layout';

const DEPTH_MARKER = 3;
const MARKER_SIZE = 60;
const SHADOW = 'ui/map-node-shadow';
const WALK_MS = 1000;
/** Little hops along the gap, each `HOP_PX` high before the depth scale. */
const HOPS = 3;
const HOP_PX = 16;
const BOB_PX = 6;
const PULSE = { grow: 1.15, ms: 180, repeat: 1 } as const;

/**
 * The player's red General, standing on the node to play next. After a win it walks the stone path from the node just
 * cleared to the one just opened, then that node pulses.
 */
export class MapMarker {
	private readonly root: GameObjects.Container;
	private readonly piece: GameObjects.Image;
	private readonly nodes: ReadonlyMap<number, MapNode>;
	private at: number;

	constructor(scene: Scene, at: number, nodes: ReadonlyMap<number, MapNode>) {
		this.nodes = nodes;
		this.at = Math.min(at, ENDLESS_NODE);
		const stage = pieceStage(this.at);
		bakePieces(scene, stage);
		const shadow = scene.add
			.image(0, 0, SHADOW)
			.setDisplaySize(MARKER_SIZE * 0.9, MARKER_SIZE * 0.3);
		this.piece = scene.add
			.image(0, -MARKER_SIZE / 2, pieceFrame({ side: 'red', kind: 'general' }, stage))
			.setDisplaySize(MARKER_SIZE, MARKER_SIZE);
		const body = scene.add.container(0, 0, [this.piece]);
		this.root = scene.add.container(0, 0, [shadow, body]).setDepth(DEPTH_MARKER);
		scene.tweens.add({
			targets: body,
			y: -BOB_PX,
			duration: 700,
			yoyo: true,
			repeat: -1,
			ease: 'Sine.InOut',
		});
		this.place(this.at, 0);
	}

	/** The node the marker stands on, or walks toward. */
	get node(): number {
		return this.at;
	}

	/** Walks from node `from` to the next, calling `follow` with the path position each frame, then pulses that node. */
	walk(scene: Scene, from: number, follow: (u: number) => void): Promise<void> {
		this.at = from + 1;
		const step = { k: 0 };
		this.place(from, 0);
		return new Promise((resolve) => {
			scene.tweens.add({
				targets: step,
				k: 1,
				duration: WALK_MS,
				ease: 'Sine.InOut',
				onUpdate: () => {
					this.place(from, step.k);
					follow(from + step.k);
				},
				onComplete: () => {
					playSfx(SFX.move);
					this.pulse(scene, from + 1);
					resolve();
				},
			});
		});
	}

	/** Puts the marker `k` of the way from node `from` to the next, lifted onto the stones' back edges and hopping. */
	private place(from: number, k: number): void {
		const u = from + k;
		const { x, y } = nodePoint(u);
		const lift = (id: number) => {
			const node = this.nodes.get(id);
			return node ? node.stand.y - nodePoint(id).y : 0;
		};
		const ground = lift(from) + (lift(from + 1) - lift(from)) * k;
		const hop = HOP_PX * Math.abs(Math.sin(Math.PI * HOPS * k));
		this.root.setPosition(x, y + ground).setScale(depthOf(u));
		this.piece.setY(-MARKER_SIZE / 2 - hop);
	}

	private pulse(scene: Scene, id: number): void {
		const root = this.nodes.get(id)?.root;
		if (!root) return;
		scene.tweens.add({
			targets: root,
			scale: root.scale * PULSE.grow,
			duration: PULSE.ms,
			yoyo: true,
			repeat: PULSE.repeat,
			ease: 'Sine.Out',
		});
	}
}
