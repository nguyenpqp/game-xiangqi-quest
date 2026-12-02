import type { GameContext, MenuScreen } from '@zp/nibble';
import { designView } from '@zp/nibble/library/platform';
import { makeText } from '@zp/nibble/library/ui';
import { makePressable } from '@zp/nibble/phaser';
import type { GameObjects, Scene } from 'phaser';
import { MATCH_LEVELS, MATCH_MODE, STARS_PER_LEVEL, type Strength } from '../config';
import { t } from '../i18n';
import { playSfx, SFX } from '../view';
import { PAPER, PAPER_INK, PAPER_RED, RED } from './map-paper';

const DEPTH_PICKER = 50;
const PANEL = { width: 600, pad: 36, title: 96, radius: 26 } as const;
const ROW = { width: 528, height: 96, gap: 16, radius: 22 } as const;
const STAR = 'ui/star';
const STAR_SIZE = 30;
const STAR_OFF = { tint: 0x5c4a3a, alpha: 0.7 } as const;
const GOLD = 0xe8b23a;
const WOOD = 0x6b3f1f;

/** Seen once the player opened the picker: "Play the bot" stops pulsing. */
export const MATCH_SEEN = 'match.seen';

export interface PickerHost {
	pick(d: Strength): void;
	/** The panel closed with no pick. */
	closed(): void;
}

/** The lowest level with no win, which the picker lights; null once every level has one. */
const recommended = (stars: (d: Strength) => number): Strength | null =>
	MATCH_LEVELS.find((d) => stars(d) === 0) ?? null;

/**
 * The difficulty picker over the map: a row per bot level with its name and the stars won there. Every level is open.
 * A tap on a row picks it; Back or a tap beside the panel closes it.
 */
export function openPicker(
	scene: Scene,
	menu: MenuScreen,
	ctx: Pick<GameContext, 'progress' | 'seen'>,
	host: PickerHost,
): void {
	ctx.seen.mark(MATCH_SEEN);
	const bot = ctx.progress.of(MATCH_MODE);
	const view = designView(scene);
	const root = scene.add
		.container(view.x + view.width / 2, view.y + view.height / 2)
		.setDepth(DEPTH_PICKER);
	let open = true;
	/** Takes the panel down once, then runs `then`; Back has already released the popup. */
	const finish = (then: () => void, release?: () => void) => {
		if (!open) return;
		open = false;
		release?.();
		root.destroy();
		then();
	};
	const close = menu.popup({ onBack: () => finish(() => host.closed()) });
	const dim = scene.add
		.rectangle(0, 0, view.width, view.height, 0x000000, 0.55)
		.setInteractive()
		.setName('match.close')
		.on('pointerup', () => finish(() => host.closed(), close));
	const height = PANEL.title + MATCH_LEVELS.length * (ROW.height + ROW.gap) + PANEL.pad;
	const panel = scene.add
		.rectangle(0, 0, PANEL.width, height, PAPER)
		.setStrokeStyle(5, RED)
		.setInteractive();
	const top = -height / 2;
	const title = makeText(scene, {
		y: top + PANEL.title / 2 + 8,
		text: t('match.pick'),
		size: 40,
		color: PAPER_RED,
		maxWidth: PANEL.width - 2 * PANEL.pad,
	});
	root.add([dim, panel, title]);
	const glow = recommended((d) => bot.stars(d));
	MATCH_LEVELS.forEach((d, i) => {
		const y = top + PANEL.title + i * (ROW.height + ROW.gap) + ROW.height / 2;
		root.add(
			row(scene, d, y, bot.stars(d), d === glow, () => {
				playSfx(SFX.tap);
				finish(() => host.pick(d), close);
			}),
		);
	});
}

function row(
	scene: Scene,
	d: Strength,
	y: number,
	stars: number,
	lit: boolean,
	pick: () => void,
): GameObjects.Container {
	const root = scene.add.container(0, y);
	const rect = [-ROW.width / 2, -ROW.height / 2, ROW.width, ROW.height, ROW.radius] as const;
	const plate = scene.add
		.graphics()
		.fillStyle(0xfff9ec)
		.fillRoundedRect(...rect)
		.lineStyle(3, WOOD, 0.6)
		.strokeRoundedRect(...rect);
	const left = -ROW.width / 2;
	const number = scene.add.circle(left + 52, 0, 30, RED).setStrokeStyle(3, GOLD);
	const digit = makeText(scene, { x: left + 52, text: String(d), size: 34, color: '#fff4dc' });
	const name = makeText(scene, {
		x: left + 96,
		text: t(`match.name.${d}`),
		size: 34,
		color: PAPER_INK,
		maxWidth: 230,
	}).setOrigin(0, 0.5);
	const slots = Array.from({ length: STARS_PER_LEVEL }, (_, i) => {
		const star = scene.add
			.image(ROW.width / 2 - 40 - (STARS_PER_LEVEL - 1 - i) * (STAR_SIZE + 4), 0, STAR)
			.setDisplaySize(STAR_SIZE, STAR_SIZE);
		return i < stars ? star : star.setTint(STAR_OFF.tint).setAlpha(STAR_OFF.alpha);
	});
	root.add([plate, number, digit, name, ...slots]);
	if (lit) {
		const ring = scene.add
			.graphics()
			.lineStyle(6, GOLD)
			.strokeRoundedRect(...rect);
		root.addAt(ring, 0);
		scene.tweens.add({ targets: ring, alpha: 0.35, duration: 700, yoyo: true, repeat: -1 });
	}
	const { hit } = makePressable(scene, root, {
		width: ROW.width,
		height: ROW.height,
		onTap: pick,
	});
	hit.setName(`match.level.${d}`);
	return root;
}
