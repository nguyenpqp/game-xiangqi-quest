import { makeButton } from '@zp/nibble/library/ui';
import type { GameObjects, Scene } from 'phaser';
import { playSfx, SFX } from '../view';
import { plateHitArea } from './plate-hit';
import { pressSpring } from './press-fx';

/** A wood disc behind white icons, which pale paper would wash out. */
const PLATE = { color: 0x6b3f1f, alpha: 0.85, rim: 0xf6e3bd } as const;
export const PLATE_RADIUS = 44;

/**
 * A round button on the wood plate, `size` across, named `name` for tests; `run` runs on a tap unless `blocked`
 * says the tap was part of a drag.
 */
export function plateButton(
	scene: Scene,
	o: { name: string; texture: string; size: number; blocked?: () => boolean; run: () => void },
): GameObjects.Container {
	const frame = scene.textures.getFrame(o.texture);
	const button = makeButton(scene, {
		texture: o.texture,
		scale: o.size / Math.max(frame.width, frame.height),
		onClick: () => {
			if (o.blocked?.()) return;
			bounce.up();
			playSfx(SFX.tap);
			o.run();
		},
	});
	// The kit's press scales the button's root; the bounce scales this wrapper, so the two never fight.
	const wrapper = scene.add.container(0, 0, [button.root]);
	const bounce = pressSpring(scene, wrapper);
	button.hit.setName(o.name);
	// The kit sizes the hit to the icon, which is smaller than the plate drawn behind it.
	Object.assign(
		(button.hit.input as NonNullable<typeof button.hit.input>).hitArea,
		plateHitArea(frame, button.root.scale, PLATE_RADIUS),
	);
	const plate = scene.add
		.circle(0, 0, PLATE_RADIUS / button.root.scale, PLATE.color, PLATE.alpha)
		.setStrokeStyle(3 / button.root.scale, PLATE.rim);
	button.root.addAt(plate, 0);
	return wrapper;
}
