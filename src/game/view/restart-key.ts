import { type HudSlot, makePressable } from '@zp/nibble/phaser';
import type Phaser from 'phaser';

/** Emitted on `game.events` by the HUD's restart key; the board scene restarts its level on it. */
export const RESTART_EVENT = 'board.restart';

/** The kit's HUD glyphs: cream with a dark brown outline. */
const CREAM = 0xfff1d6;
const OUTLINE = 0x4a2a12;
/** The arc runs clockwise from START to END, leaving a gap at the upper right where the arrowhead points. */
const START = Math.PI / 6;
const END = (Math.PI * 5) / 3;

function drawArrow(
	g: Phaser.GameObjects.Graphics,
	c: number,
	r: number,
	line: number,
	color: number,
): void {
	const head = r * 0.62 + line / 2;
	const ex = c + r * Math.cos(END);
	const ey = c + r * Math.sin(END);
	// Clockwise travel on a y-down screen: the tangent at angle a is (-sin a, cos a), the normal (cos a, sin a).
	const tx = -Math.sin(END);
	const ty = Math.cos(END);
	const nx = Math.cos(END);
	const ny = Math.sin(END);
	g.lineStyle(line, color).beginPath().arc(c, c, r, START, END, false).strokePath();
	g.fillStyle(color).fillTriangle(
		ex + tx * head,
		ey + ty * head,
		ex + nx * head * 0.8,
		ey + ny * head * 0.8,
		ex - nx * head * 0.8,
		ey - ny * head * 0.8,
	);
}

/** The HUD's `right` slot: a circular arrow next to Settings that restarts the level, drawn only in a round. */
export const restartKey: HudSlot = (scene, box, host) => {
	const size = Math.min(box.width, box.height);
	const root = scene.add.container(box.x + box.width / 2, box.y + box.height / 2);
	if (!host.inRound) return root;
	const texture = `hud/restart-${Math.round(size)}`;
	if (!scene.textures.exists(texture)) {
		const g = scene.make.graphics({}, false);
		const r = size * 0.27;
		drawArrow(g, size / 2, r, size * 0.2, OUTLINE);
		drawArrow(g, size / 2, r, size * 0.11, CREAM);
		g.generateTexture(texture, size, size).destroy();
	}
	root.add(scene.add.image(0, 0, texture));
	const { hit } = makePressable(scene, root, {
		width: size,
		height: size,
		onTap: () => scene.game.events.emit(RESTART_EVENT),
	});
	hit.setName('board.restart');
	return root;
};
