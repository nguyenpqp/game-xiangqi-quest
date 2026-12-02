import type { ResultHost } from '@zp/nibble';
import { warmResultPopup } from '@zp/nibble/library/ui';
import { kitResult, makePressable, makeText } from '@zp/nibble/phaser';
import type { Scene } from 'phaser';
import { playSfx, SFX } from '../view';
import { jumpOf, takeJump } from './result-jump';

const BUTTON = { width: 440, height: 96, radius: 28 } as const;
/** The map's wood and cream, so the button reads as the game's next to the kit's green Next. */
const PLATE = { fill: 0xfff1d6, rim: 0x6b3f1f, rimWidth: 5 } as const;
const LABEL = { size: 36, color: '#4a2a12' } as const;

function jumpButton<R>(host: ResultHost<R>, scene: Scene, to: number) {
	const root = scene.add.container(0, 0);
	const rect = [
		-BUTTON.width / 2,
		-BUTTON.height / 2,
		BUTTON.width,
		BUTTON.height,
		BUTTON.radius,
	] as const;
	const plate = scene.add
		.graphics()
		.fillStyle(PLATE.fill)
		.fillRoundedRect(...rect)
		.lineStyle(PLATE.rimWidth, PLATE.rim)
		.strokeRoundedRect(...rect);
	const label = makeText(scene, {
		text: host.write({ key: 'result.highest', params: { level: to } }),
		size: LABEL.size,
		color: LABEL.color,
		maxWidth: BUTTON.width - 40,
	});
	root.add([plate, label]);
	let tapped = false;
	const { hit } = makePressable(scene, root, {
		width: BUTTON.width,
		height: BUTTON.height,
		onTap: () => {
			if (tapped) return;
			tapped = true;
			playSfx(SFX.tap);
			takeJump(host);
		},
	});
	hit.setName('result-highest');
	return root;
}

/** The kit's result popup; a won replay of an older level adds, above the rank, a button to the highest open level. */
export const result = kitResult((host, scene) => {
	const to = jumpOf(host);
	return to === null ? {} : { custom: jumpButton(host, scene, to) };
});

let warmed = false;

/** A `result` part of the game's turns off the kit's own warm-up of the popup, so the map warms it once. */
export function warmResult(scene: Scene): void {
	if (warmed) return;
	warmed = true;
	warmResultPopup(scene);
}
