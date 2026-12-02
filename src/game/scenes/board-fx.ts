import { designView } from '@zp/nibble/library/platform';
import { createTutorialDim, reduceMotion } from '@zp/nibble/library/ui';
import { confetti, nudge } from '@zp/nibble/phaser';
import type Phaser from 'phaser';
import { FX_TIMING } from '../config';
import type { Move } from '../logic/xiangqi';
import { FX_ATLAS, FX_INK, FX_LANTERN, GRID, pointOf } from '../view';
import { DEPTH as BOARD_DEPTH } from './board-draw';

/** Ink and the loss dim sit between the goal marker and the pieces; the win's paper goes over everything. */
const DEPTH = {
	ink: BOARD_DEPTH.marker + 0.5,
	lossDim: BOARD_DEPTH.marker + 0.6,
	flying: BOARD_DEPTH.piece + 0.5,
	celebrate: 10,
} as const;
const INK_SIZE = GRID * 1.5;
const SHAKE_INTENSITY = 0.005;
const PAPER_COLORS = [0xc8102e, 0xe03a2f, 0xa50d1f, 0xf2c14e, 0xd4a017, 0xfbe3a1];
const LANTERNS = 4;
const DIM_ALPHA = 0.45;

/** The board's ink-and-paper effects: a capture, the win before the result, the loss before the fail screen. */
export class BoardFx {
	private readonly scene: Phaser.Scene;
	private readonly top: number;
	private readonly drops: Phaser.GameObjects.Particles.ParticleEmitter;
	private readonly layer: Phaser.GameObjects.Container;
	private dim: Phaser.GameObjects.Rectangle | null = null;

	constructor(scene: Phaser.Scene, top: number) {
		this.scene = scene;
		this.top = top;
		this.drops = scene.add
			.particles(0, 0, FX_ATLAS.key, {
				frame: FX_INK,
				emitting: false,
				lifespan: FX_TIMING.capture.splashMs,
				speed: { min: 90, max: 230 },
				scale: { start: 0.1, end: 0.03 },
				alpha: { start: 0.9, end: 0 },
				rotate: { min: 0, max: 360 },
			})
			.setDepth(DEPTH.ink);
		this.layer = scene.add.container(0, 0).setDepth(DEPTH.celebrate);
	}

	/** Ink bursts under the capturing piece; the captured one flies away from it, spins, fades and is destroyed. */
	capture(captured: Phaser.GameObjects.Image, move: Move): void {
		const { splashMs, flyMs, shakeMs } = FX_TIMING.capture;
		const at = pointOf(move.to, this.top);
		const still = reduceMotion();
		const ink = this.scene.add
			.image(at.x, at.y, FX_ATLAS.key, FX_INK)
			.setDepth(DEPTH.ink)
			.setAlpha(0.85);
		const inkScale = INK_SIZE / Math.max(ink.width, ink.height);
		ink.setScale(still ? inkScale : inkScale * 0.3).setAngle(Math.random() * 360);
		this.scene.tweens.add({
			targets: ink,
			scale: { value: inkScale, ease: 'Cubic.easeOut' },
			alpha: { value: 0, ease: 'Quad.easeIn' },
			duration: splashMs,
			onComplete: () => ink.destroy(),
		});
		const from = pointOf(move.from, this.top);
		const dx = at.x - from.x;
		const dy = at.y - from.y;
		const length = Math.hypot(dx, dy);
		const flight = {
			x: at.x + (dx / length) * GRID * 0.9,
			y: at.y + (dy / length) * GRID * 0.9 - GRID * 0.4,
			angle: dx >= 0 ? 50 : -50,
			scale: captured.scale * 0.8,
		};
		this.scene.tweens.add({
			targets: captured.setDepth(DEPTH.flying),
			...(still ? {} : flight),
			alpha: 0,
			duration: flyMs,
			ease: 'Quad.easeOut',
			onComplete: () => captured.destroy(),
		});
		if (still) return;
		this.drops.explode(8, at.x, at.y);
		this.scene.cameras.main.shake(shakeMs, SHAKE_INTENSITY);
	}

	/** Red and gold paper falls and lanterns rise; resolves when the kit may show the result. */
	win(): Promise<void> {
		if (reduceMotion()) return Promise.resolve();
		const ms = FX_TIMING.win.beatMs;
		const view = designView(this.scene);
		confetti(this.scene, {
			x: view.x + view.width / 2,
			y: view.y + view.height * 0.1,
			spread: 'wide',
			colors: PAPER_COLORS,
			count: 70,
			layer: this.layer,
		});
		for (let i = 0; i < LANTERNS; i++) {
			const x = view.x + (view.width * (i + 0.5)) / LANTERNS + (Math.random() - 0.5) * 60;
			const lantern = this.scene.add
				.image(x, view.y + view.height + 80, FX_ATLAS.key, FX_LANTERN)
				.setScale(0.6 + Math.random() * 0.3)
				.setAlpha(0);
			this.layer.add(lantern);
			this.scene.tweens.add({
				targets: lantern,
				y: view.y + view.height * (0.25 + Math.random() * 0.2),
				x: x + (Math.random() - 0.5) * 50,
				alpha: { value: 1, duration: 300 },
				duration: ms,
				delay: i * 90,
				ease: 'Sine.easeOut',
				onComplete: () => lantern.destroy(),
			});
		}
		// Settles on a shutdown too, so the kit never waits on a board that is gone.
		return new Promise((resolve) => {
			this.scene.time.delayedCall(ms, resolve);
			this.scene.events.once('shutdown', resolve);
		});
	}

	/** The board dims and red's pieces shake; `done` runs when the kit may show the fail screen. */
	lose(reds: readonly Phaser.GameObjects.Image[], done: () => void): void {
		if (reduceMotion()) {
			done();
			return;
		}
		const { dimMs, shakeMs, beatMs } = FX_TIMING.loss;
		this.dim = createTutorialDim(this.scene, 'board.lossDim', 255)
			.setDepth(DEPTH.lossDim)
			.setAlpha(0);
		this.scene.tweens.add({ targets: this.dim, alpha: DIM_ALPHA, duration: dimMs });
		for (const sprite of reds)
			nudge(this.scene, sprite, { amount: 6, duration: shakeMs, swings: 4 });
		// The scene's clock drops the call on a restart, so a dead round never reports.
		this.scene.time.delayedCall(beatMs, done);
	}

	/** A revive brings the board back. */
	clearLoss(): void {
		this.dim?.destroy();
		this.dim = null;
	}
}
