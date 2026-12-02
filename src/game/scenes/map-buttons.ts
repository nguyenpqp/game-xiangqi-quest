import type { GameContext } from '@zp/nibble';
import type { ViewRect } from '@zp/nibble/library/platform';
import { makeText, uiKey } from '@zp/nibble/library/ui';
import type { GameObjects, Scene } from 'phaser';
import { t } from '../i18n';
import { bakeTexture } from './ambience-textures';
import { PAPER, PAPER_INK, RED } from './map-paper';
import { matchIcon, pulse } from './match-button';
import { PLATE_RADIUS, plateButton } from './plate-button';

/** Gap from the safe area's edge to the Home and Settings buttons. */
const EDGE = 16;
const DEPTH_BUTTONS = 10;
/** The kit HUD's button size, so the map's Home and Settings match the board's. */
const BUTTON_SIZE = 72;
/** Room under a first-row button for the label of a second-row button. */
const BOOK_GAP = 40;
/** "Play the bot" is centred on a right-edge button: its label must stay inside the safe area. */
const MATCH_LABEL_WIDTH = 2 * EDGE + BUTTON_SIZE - 8;
const BOOK_INK = 0x6b3f1f;
const BOOK = { key: 'map/rulebook', width: 64, height: 52 } as const;

type ButtonContext = Pick<GameContext, 'buttons' | 'home' | 'settings'>;

export interface Pinned {
	readonly object: GameObjects.Container;
	readonly side: 'left' | 'right';
	readonly row: 0 | 1;
}

/** "Play the bot", once open: it pulses until its first tap. */
export interface MatchButton {
	readonly pulse: boolean;
	run(): void;
}

/** An open book in red covers: the Rulebook's icon. */
function bookTexture(scene: Scene): string {
	const { width: w, height: h } = BOOK;
	return bakeTexture(scene, BOOK.key, w, h, (g) => {
		g.fillStyle(RED).fillRoundedRect(0, 6, w, h - 6, 6);
		g.fillStyle(PAPER)
			.fillTriangle(w / 2, 10, 5, 4, 5, h - 6)
			.fillTriangle(w / 2, 10, w / 2, h - 2, 5, h - 6)
			.fillTriangle(w / 2, 10, w - 5, 4, w - 5, h - 6)
			.fillTriangle(w / 2, 10, w / 2, h - 2, w - 5, h - 6);
		g.lineStyle(2, BOOK_INK, 0.7);
		for (const y of [18, 26, 34]) {
			g.lineBetween(10, y - 4, w / 2 - 6, y);
			g.lineBetween(w / 2 + 6, y, w - 10, y - 4);
		}
		g.lineStyle(2, 0x8e1015).lineBetween(w / 2, 10, w / 2, h - 2);
	});
}

/** A smaller round button with its label under it, for the second row. */
function labelled(
	scene: Scene,
	o: {
		name: string;
		texture: string;
		text: string;
		labelWidth: number;
		blocked: () => boolean;
		run: () => void;
	},
): GameObjects.Container {
	const button = plateButton(scene, { ...o, size: BUTTON_SIZE * 0.8 });
	const label = makeText(scene, {
		y: PLATE_RADIUS + 14,
		text: o.text,
		size: 22,
		color: '#fff4dc',
		outline: { color: PAPER_INK, px: 3 },
		maxWidth: o.labelWidth,
	});
	return button.add(label);
}

/**
 * The kit draws no HUD here, so the map draws the Home and Settings the Console allows, in the kit's HUD art, the
 * Rulebook button under Home and, once open, "Play the bot" under Settings.
 */
export function drawButtons(
	scene: Scene,
	ctx: ButtonContext,
	dragged: () => boolean,
	openRulebook: () => void,
	match: MatchButton | null,
): Pinned[] {
	const { buttons } = ctx;
	const make = (
		name: 'map.home' | 'map.settings',
		file: 'btnHome' | 'btnSetting',
		side: Pinned['side'],
		run: () => void,
	): Pinned => ({
		object: plateButton(scene, {
			name,
			texture: uiKey('hud', file),
			size: BUTTON_SIZE,
			blocked: dragged,
			run,
		}).setDepth(DEPTH_BUTTONS),
		side,
		row: 0,
	});
	const book = labelled(scene, {
		name: 'map.rulebook',
		texture: bookTexture(scene),
		text: t('map.rulebook'),
		labelWidth: BUTTON_SIZE + 40,
		blocked: dragged,
		run: openRulebook,
	});
	return [
		...(buttons.home ? [make('map.home', 'btnHome', 'left', () => ctx.home())] : []),
		...(buttons.settings
			? [make('map.settings', 'btnSetting', 'right', () => ctx.settings())]
			: []),
		// Under Home when the Console shows it, else in Home's place.
		{ object: book.setDepth(DEPTH_BUTTONS), side: 'left', row: buttons.home ? 1 : 0 },
		...(match
			? [
					{
						object: matchButton(scene, match, dragged),
						side: 'right',
						row: buttons.settings ? 1 : 0,
					} as const,
				]
			: []),
	];
}

/** The press scales the button itself, so the pulse scales a container around it. */
function matchButton(
	scene: Scene,
	match: MatchButton,
	dragged: () => boolean,
): GameObjects.Container {
	let stop: (() => void) | null = null;
	const button = labelled(scene, {
		name: 'map.match',
		texture: matchIcon(scene),
		text: t('map.match'),
		labelWidth: MATCH_LABEL_WIDTH,
		blocked: dragged,
		run: () => {
			stop?.();
			match.run();
		},
	});
	const outer = scene.add.container(0, 0, [button]).setDepth(DEPTH_BUTTONS);
	if (match.pulse) stop = pulse(scene, outer);
	return outer;
}

/** Pins the buttons to the safe area's top corners, the second row under the first; the map calls it on every scroll. */
export function placeButtons(pinned: readonly Pinned[], safe: ViewRect): void {
	const inset = EDGE + BUTTON_SIZE / 2;
	for (const { object, side, row } of pinned) {
		object.setPosition(
			side === 'left' ? safe.x + inset : safe.x + safe.width - inset,
			safe.y + inset + row * (BUTTON_SIZE + BOOK_GAP),
		);
	}
}
