import { designView, type ViewRect } from '@zp/nibble/library/platform';
import { type GameObjects, Math as PMath, type Scene } from 'phaser';
import { CHAPTER_SCENES, type Motion } from '../config';
import { ambienceKey, bakeAmbience } from './ambience-textures';
import { cross, fallConfig } from './board-ambience';
import { regionSpan } from './map-layout';
import { type BgTile, bgPoint, MAP_DEPTH } from './map-regions';

type Fall = Extract<Motion, { kind: 'fall' }>;
type Cross = Extract<Motion, { kind: 'cross' }>;

const rand = PMath.FloatBetween;
const FALL = { count: 9, speed: 55, sway: 35 } as const;
const PETALS: Fall = { kind: 'fall', shape: 'petal', tint: 0xf3a9bb, ...FALL };
/** Mist drifts by at `parallax` of the scroll, so it reads as nearer than the path, and slides to and fro at rest. */
const MIST = { count: 4, alpha: 0.32, parallax: 0.35, range: 90 } as const;
const BIRDS: Cross = {
	kind: 'cross',
	shape: 'bird',
	tint: 0x3a3a3a,
	count: 3,
	everyMs: 11000,
	durationMs: 9000,
};
const GLINT = { count: 6, everyMs: 420, ms: 700, alpha: 0.9 } as const;
/** Points on the river of the map background tile, in the tile's own pixels (480x700). */
const RIVER: readonly (readonly [number, number])[] = [
	[320, 254],
	[285, 272],
	[265, 290],
	[300, 302],
	[360, 304],
	[420, 316],
	[465, 322],
	[470, 472],
	[420, 482],
	[365, 506],
	[310, 522],
	[255, 546],
	[200, 562],
	[150, 580],
	[70, 606],
	[45, 630],
	[85, 652],
	[150, 672],
];
/** Each region's top row, bottom region first. */
const REGION_TOPS = CHAPTER_SCENES.map((_, i) => regionSpan(i).top);

/** What falls in a chapter's region: its own leaves or snow where it has some, else peach petals; never rain. */
function fallOf(region: number): Fall {
	const fall = CHAPTER_SCENES[region]?.motions.find((m): m is Fall => m.kind === 'fall');
	return fall && fall.shape !== 'drop' ? { ...fall, ...FALL } : PETALS;
}

function regionAt(y: number): number {
	const index = REGION_TOPS.findIndex((top) => y >= top);
	return index < 0 ? REGION_TOPS.length - 1 : index;
}

/**
 * The map's living air: petals (or the region's leaves or snow) falling over the view, mist drifting at its own
 * pace as the map scrolls, a flock of birds now and then, and glints on the river. A fixed few objects, moved with the
 * view in `follow`, so the cost stays the same anywhere on the map.
 */
export class MapAmbience {
	private readonly scene: Scene;
	private readonly bg: BgTile;
	private readonly falls = new Map<Fall, GameObjects.Particles.ParticleEmitter>();
	/** The view-anchored mist, under the path, and birds, over everything; `follow` moves both with the view. */
	private readonly air: GameObjects.Container;
	private readonly sky: GameObjects.Container;
	private readonly mist: GameObjects.Image[] = [];
	private readonly glints: GameObjects.Image[] = [];
	private view: ViewRect | null = null;
	private region = -1;
	private next = 0;

	constructor(scene: Scene, bg: BgTile) {
		this.scene = scene;
		this.bg = bg;
		bakeAmbience(scene);
		const width = designView(scene).width;
		this.air = scene.add.container(0, 0).setDepth(MAP_DEPTH.mist);
		for (let i = 0; i < MIST.count; i++) {
			const x = width * ((i * 0.37) % 1);
			const cloud = scene.add
				.image(x, 0, ambienceKey('mist'))
				.setAlpha(MIST.alpha)
				.setScale(rand(1.6, 2.4), rand(0.9, 1.3));
			scene.tweens.add({
				targets: cloud,
				x: x + (i % 2 ? MIST.range : -MIST.range),
				duration: rand(8000, 14000),
				yoyo: true,
				repeat: -1,
				ease: 'Sine.InOut',
			});
			this.mist.push(cloud);
		}
		this.air.add(this.mist);
		this.sky = scene.add.container(0, 0).setDepth(MAP_DEPTH.sky);
		for (let i = 0; i < GLINT.count; i++) {
			this.glints.push(
				scene.add.image(0, 0, ambienceKey('glow')).setAlpha(0).setDepth(MAP_DEPTH.glint),
			);
		}
		scene.time.addEvent({
			delay: BIRDS.everyMs,
			startAt: BIRDS.everyMs - 2500,
			loop: true,
			callback: () => {
				if (!this.view) return;
				const { width: w, height: h } = this.view;
				cross(scene, BIRDS, { x: 0, y: 0, width: w, height: h }, (shape, x, y, tint) => {
					const bird = scene.add.image(x, y, ambienceKey(shape)).setTint(tint);
					this.sky.add(bird);
					return bird;
				});
			},
		});
		scene.time.addEvent({ delay: GLINT.everyMs, loop: true, callback: () => this.glint() });
	}

	/** Moves the air with the view; `offset` is the map's scroll, which sets the mist's parallax. */
	follow(view: ViewRect, offset: number): void {
		this.view = view;
		this.air.setPosition(view.x, view.y);
		this.sky.setPosition(view.x, view.y);
		const lane = view.height / MIST.count;
		this.mist.forEach((cloud, i) => {
			cloud.y = PMath.Wrap(i * lane - offset * MIST.parallax, -lane, view.height + lane);
		});
		for (const emitter of this.falls.values()) emitter.setPosition(view.x, view.y);
		const region = regionAt(view.y + view.height / 2);
		if (region !== this.region) this.fallIn(region, view);
	}

	private fallIn(region: number, view: ViewRect): void {
		this.region = region;
		const fall = fallOf(region);
		const same = [...this.falls.keys()].find((f) => f.shape === fall.shape && f.tint === fall.tint);
		for (const [f, emitter] of this.falls) if (f !== same) emitter.stop();
		if (same) {
			this.falls.get(same)?.start();
			return;
		}
		const emitter = this.scene.add
			.particles(view.x, view.y, ambienceKey(fall.shape), fallConfig(fall, view))
			.setDepth(MAP_DEPTH.sky);
		this.falls.set(fall, emitter);
	}

	/** One glint lights up on the river somewhere in the view, then fades. */
	private glint(): void {
		const view = this.view;
		const glint = this.glints[this.next];
		if (!view || !glint || glint.alpha > 0) return;
		this.next = (this.next + 1) % this.glints.length;
		const [px, py] = RIVER[Math.floor(rand(0, RIVER.length))] as readonly [number, number];
		const { x, y } = bgPoint(px, py, view.y + rand(0, view.height), this.bg);
		glint.setPosition(x + rand(-10, 10), y).setScale(rand(0.5, 0.9), rand(0.25, 0.4));
		this.scene.tweens.add({
			targets: glint,
			alpha: GLINT.alpha,
			duration: GLINT.ms / 2,
			yoyo: true,
			ease: 'Sine.InOut',
			onComplete: () => glint.setAlpha(0),
		});
	}
}
