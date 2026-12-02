import type { GameContext } from '@zp/nibble';
import type { ViewRect } from '@zp/nibble/library/platform';
import { makeButton, uiKey } from '@zp/nibble/library/ui';
import type { GameObjects, Scene } from 'phaser';
import { playSfx, SFX } from '../view';
import { pressSpring } from './press-fx';

/** Gap from the safe area's edge to the Home and Settings buttons. */
const EDGE = 16;
const DEPTH_BUTTONS = 10;
/** The kit HUD's button size, so the map's Home and Settings match the board's. */
const BUTTON_SIZE = 72;
/** A wood disc behind the kit's white icons, which the pale map would wash out. */
const PLATE = { color: 0x6b3f1f, alpha: 0.85, rim: 0xf6e3bd, radius: 44 } as const;

type ButtonContext = Pick<GameContext, 'buttons' | 'home' | 'settings'>;

export interface Pinned {
	readonly object: GameObjects.Container;
	readonly side: 'left' | 'right';
}

/** The kit draws no HUD here, so the map draws the Home and Settings the Console allows, in the kit's HUD art. */
export function drawButtons(scene: Scene, ctx: ButtonContext, dragged: () => boolean): Pinned[] {
	const { buttons } = ctx;
	const make = (
		key: 'map.home' | 'map.settings',
		file: 'btnHome' | 'btnSetting',
		side: Pinned['side'],
		run: () => void,
	): Pinned => {
		const texture = uiKey('hud', file);
		const source = scene.textures.get(texture).getSourceImage();
		const button = makeButton(scene, {
			texture,
			scale: BUTTON_SIZE / Math.max(source.width, source.height),
			onClick: () => {
				if (dragged()) return;
				bounce.up();
				playSfx(SFX.tap);
				run();
			},
		});
		// The kit's press scales the button's root; the bounce scales this wrapper, so the two never fight.
		const wrapper = scene.add.container(0, 0, [button.root]);
		const bounce = pressSpring(scene, wrapper);
		button.hit.setName(key);
		const plate = scene.add
			.circle(0, 0, PLATE.radius / button.root.scale, PLATE.color, PLATE.alpha)
			.setStrokeStyle(3 / button.root.scale, PLATE.rim);
		button.root.addAt(plate, 0);
		return { object: wrapper.setDepth(DEPTH_BUTTONS), side };
	};
	return [
		...(buttons.home ? [make('map.home', 'btnHome', 'left', () => ctx.home())] : []),
		...(buttons.settings
			? [make('map.settings', 'btnSetting', 'right', () => ctx.settings())]
			: []),
	];
}

/** Pins the buttons to the safe area's top corners; the map calls it on every scroll. */
export function placeButtons(pinned: readonly Pinned[], safe: ViewRect): void {
	const inset = EDGE + BUTTON_SIZE / 2;
	for (const { object, side } of pinned) {
		object.setPosition(
			side === 'left' ? safe.x + inset : safe.x + safe.width - inset,
			safe.y + inset,
		);
	}
}
