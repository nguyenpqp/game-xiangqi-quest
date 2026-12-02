import { designView, type ViewRect } from '@zp/nibble/library/platform';
import { type GameObjects, Math as PMath, type Scene, type Types } from 'phaser';
import type { Band, Motion, Shape } from '../config';
import { ambienceKey, bakeAmbience } from './ambience-textures';

/** Under the board (depth 0): the painting, then its motion. */
export const AMBIENCE_DEPTH = { painting: -2, motion: -1 } as const;
/** Share of the view height each of the top and bottom bands takes; the board hides the middle. */
const BAND = 0.2;

const rand = PMath.FloatBetween;

/** Starts a chapter's motion layers; they run until the scene shuts down. `painting` is the background's shown bounds. */
export function playAmbience(scene: Scene, motions: readonly Motion[], painting: ViewRect): void {
	bakeAmbience(scene);
	const view = designView(scene);
	const bandY = (band: Band, i: number): number => {
		const top = band === 'top' || (band === 'both' && i % 2 === 0);
		const h = view.height * BAND;
		return top ? rand(view.y, view.y + h) : rand(view.y + view.height - h, view.y + view.height);
	};
	const randX = () => rand(view.x, view.x + view.width);
	const add = (shape: Shape, x: number, y: number, tint: number) =>
		scene.add.image(x, y, ambienceKey(shape)).setTint(tint).setDepth(AMBIENCE_DEPTH.motion);

	for (const m of motions) {
		switch (m.kind) {
			case 'fall':
				scene.add
					.particles(view.x, view.y, ambienceKey(m.shape), fallConfig(m, view))
					.setDepth(AMBIENCE_DEPTH.motion);
				break;
			case 'drift':
				for (let i = 0; i < m.count; i++) {
					const x = randX();
					const cloud = add('mist', x, bandY(m.band, i), m.tint)
						.setAlpha(m.alpha)
						.setScale(rand(1.2, 2.2), rand(0.8, 1.4));
					scene.tweens.add({
						targets: cloud,
						x: x + (i % 2 ? m.range : -m.range),
						duration: rand(8000, 14000),
						yoyo: true,
						repeat: -1,
						ease: 'Sine.InOut',
					});
				}
				break;
			case 'cross':
				scene.time.addEvent({
					delay: m.everyMs,
					startAt: m.everyMs - 1000,
					loop: true,
					callback: () => cross(scene, m, view, add),
				});
				break;
			case 'sway':
				for (let i = 0; i < m.count; i++) {
					const x = view.x + ((i + rand(0, 1)) / m.count) * view.width;
					const blade = add('blade', x, view.y + view.height + 8, m.tint)
						.setOrigin(0.5, 1)
						.setScale(rand(0.8, 1.2), rand(0.9, 1.7))
						.setAlpha(0.9);
					scene.tweens.add({
						targets: blade.setAngle(-4),
						angle: rand(5, 9),
						duration: rand(1400, 2200),
						delay: rand(0, 1000),
						yoyo: true,
						repeat: -1,
						ease: 'Sine.InOut',
					});
				}
				break;
			case 'twinkle':
				for (let i = 0; i < m.count; i++) {
					const x = randX();
					const y = bandY(m.band, i);
					const glow = add('glow', x, y, m.tint).setAlpha(0).setScale(rand(0.8, 1.3));
					scene.tweens.add({
						targets: glow,
						alpha: 0.95,
						duration: rand(900, 1800),
						delay: rand(0, 2000),
						yoyo: true,
						repeat: -1,
						ease: 'Sine.InOut',
					});
					if (m.wander > 0)
						scene.tweens.add({
							targets: glow,
							x: x + rand(-m.wander, m.wander),
							y: y + rand(-m.wander, m.wander),
							duration: rand(3000, 5000),
							yoyo: true,
							repeat: -1,
							ease: 'Sine.InOut',
						});
				}
				break;
			case 'pulse': {
				const size = (painting.width * 0.3) / 24;
				const glow = add(
					'glow',
					painting.x + m.x * painting.width,
					painting.y + m.y * painting.height,
					m.tint,
				)
					.setScale(size)
					.setAlpha(0.25);
				scene.tweens.add({
					targets: glow,
					alpha: 0.6,
					scale: size * 1.12,
					duration: 3000,
					yoyo: true,
					repeat: -1,
					ease: 'Sine.InOut',
				});
				break;
			}
		}
	}
}

/** Particles that fall from just above a `view`-sized area to its bottom; the emitter stands at the area's top left. */
export function fallConfig(
	m: Extract<Motion, { kind: 'fall' }>,
	view: { readonly width: number; readonly height: number },
): Types.GameObjects.Particles.ParticleEmitterConfig {
	const lifespan = ((view.height + 60) / m.speed) * 1000;
	const drop = m.shape === 'drop';
	return {
		x: { min: -m.sway, max: view.width + m.sway },
		y: -30,
		speedY: { min: m.speed * 0.85, max: m.speed * 1.15 },
		speedX: drop ? -m.sway : { min: -m.sway, max: m.sway },
		rotate: drop
			? PMath.RadToDeg(Math.atan2(m.sway, m.speed))
			: { start: rand(0, 90), end: rand(270, 540) },
		tint: m.tint,
		alpha: drop ? 0.6 : 0.85,
		lifespan,
		frequency: lifespan / m.count,
		maxAliveParticles: m.count,
		advance: lifespan,
	};
}

/** One crossing: a small flock (or a wind streak) flies over the top band and is gone. */
export function cross(
	scene: Scene,
	m: Extract<Motion, { kind: 'cross' }>,
	view: ViewRect,
	add: (shape: Shape, x: number, y: number, tint: number) => GameObjects.Image,
): void {
	const ltr = Math.random() < 0.5;
	const bird = m.shape === 'bird';
	const y = view.y + view.height * rand(0.05, bird ? 0.14 : 0.9);
	for (let i = 0; i < m.count; i++) {
		const startX = ltr ? view.x - 60 - i * 34 : view.x + view.width + 60 + i * 34;
		const item = add(bird ? 'bird' : 'streak', startX, y + i * (bird ? 16 : 60), m.tint).setAlpha(
			bird ? 0.8 : 0,
		);
		if (bird) {
			scene.tweens.add({ targets: item, scaleY: 0.4, duration: 260, yoyo: true, repeat: -1 });
		} else {
			scene.tweens.add({ targets: item, alpha: 0.5, duration: m.durationMs / 2, yoyo: true });
		}
		scene.tweens.add({
			targets: item,
			x: ltr ? view.x + view.width + 120 : view.x - 120,
			y: item.y + rand(-30, 30),
			duration: m.durationMs,
			onComplete: () => {
				scene.tweens.killTweensOf(item);
				item.destroy();
			},
		});
	}
}
