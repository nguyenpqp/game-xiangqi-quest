import { type HudSlot, makePressable } from '@zp/nibble/phaser';

/** Emitted on `game.events` by the HUD's restart key; the board scene restarts its level on it. */
export const RESTART_EVENT = 'board.restart';

/** Drawn by scripts/restart-art.py in the look of the kit's Home and Settings keys. */
export const RESTART_ART = 'ui/hud-restart';

/** The HUD's `right` slot: a circular arrow next to Settings that restarts the level, drawn only in a round. */
export const restartKey: HudSlot = (scene, box, host) => {
	const size = Math.min(box.width, box.height);
	const root = scene.add.container(box.x + box.width / 2, box.y + box.height / 2);
	if (!host.inRound) return root;
	root.add(scene.add.image(0, 0, RESTART_ART).setDisplaySize(size * 0.85, size * 0.85));
	const { hit } = makePressable(scene, root, {
		width: size,
		height: size,
		onTap: () => scene.game.events.emit(RESTART_EVENT),
	});
	hit.setName('board.restart');
	return root;
};
