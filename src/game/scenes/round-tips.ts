import { makeText, reduceMotion } from '@zp/nibble/library/ui';
import type Phaser from 'phaser';
import { DESIGN_HEIGHT, DESIGN_WIDTH } from '../config';
import { t } from '../i18n';
import {
	attackedSquares,
	DANGER_TIP_HOLD_MS,
	isDangerTip,
	RoundTipRules,
	type Tip,
} from '../logic/assist';
import type { RoundState } from '../logic/round-state';
import type { Move, Position, Trail } from '../logic/xiangqi';
import { hud } from '../view';
import { destroy, drawDanger } from './assists/assist-draw';
import { DEPTH } from './board-draw';

const BANNER = { width: 660, padX: 28, padY: 16, gap: 14, radius: 22, size: 30 } as const;
const PAPER = 0xfff4dc;
const WOOD = 0x7a4a24;
const FLASH = { alpha: 0.1, duration: 380 } as const;
/** One yoyo is a fade out and back, so the repeats fill the danger hold. */
const FLASH_REPEAT = Math.round(DANGER_TIP_HOLD_MS / (2 * FLASH.duration)) - 1;
const DANGER_RED = 0xff2a2a;
/** The red glow around a danger tip: strokes from the outside in, each brighter, so the edge fades into the board. */
const GLOW = [
	{ pad: 12, width: 24, alpha: 0.16 },
	{ pad: 6, width: 12, alpha: 0.32 },
	{ pad: 2, width: 4, alpha: 0.95 },
] as const;
const PULSE = { low: 0.35, duration: 450 } as const;
const POP = { from: 0.88, duration: 170 } as const;

/**
 * Draws the round's tips (`RoundTipRules`) on a line above the booster row, one at a time and wrapped to fit, and
 * flashes the squares black attacks when it takes a red piece.
 */
export class RoundTips {
	private readonly scene: Phaser.Scene;
	private readonly top: number;
	private readonly rules = new RoundTipRules();
	private banner: Phaser.GameObjects.GameObject[] = [];
	private flash: Phaser.GameObjects.GameObject[] = [];
	/** The red-to-move position the tips speak about; an Undo leaves it. */
	private at: Position | null = null;

	constructor(scene: Phaser.Scene, top: number) {
		this.scene = scene;
		this.top = top;
	}

	get key(): string | null {
		return this.rules.queue.current?.key ?? null;
	}

	/** `urgent`: the answer to a tap, shown at once. */
	say(tip: Tip, urgent = false): void {
		this.redraw(() => this.rules.queue.say(tip, urgent));
	}

	/** `move` was played on `before`, giving `trail`. */
	onMove(before: Position, move: Move, trail: Trail): void {
		if (before.turn === 'red') this.clear();
		const after = this.redraw(() => this.rules.onMove(before, move, trail));
		if (after) this.flashAttacked(after);
	}

	/** Red is to move after black's reply. */
	onRedTurn(state: RoundState): void {
		this.at = state.position;
		this.redraw(() => this.rules.onRedTurn(state));
	}

	/** An Undo moved the board: what was said no longer holds. A Hint keeps the position and the tips. */
	restored(position: Position): void {
		if (position !== this.at) this.clear();
	}

	/** `searchFree`: no other search runs this frame, so the off-track check may take its time slice. */
	update(deltaMs: number, paused: boolean, searchFree: boolean): void {
		if (paused) return;
		if (this.rules.queue.tick(deltaMs)) this.draw();
		if (searchFree && this.rules.searching) this.redraw(() => this.rules.stepTrack());
	}

	clear(): void {
		this.at = null;
		this.redraw(() => this.rules.clear());
		this.scene.tweens.killTweensOf(this.flash);
		destroy(this.flash);
		this.flash = [];
	}

	/** Runs `change` and draws the tip again if the one up changed. */
	private redraw<T>(change: () => T): T {
		const before = this.rules.queue.current;
		const result = change();
		if (this.rules.queue.current !== before) this.draw();
		return result;
	}

	private flashAttacked(position: Position): void {
		this.scene.tweens.killTweensOf(this.flash);
		destroy(this.flash);
		const marks = drawDanger(this.scene, attackedSquares(position), this.top);
		this.flash = marks;
		this.scene.tweens.add({
			targets: marks,
			...FLASH,
			repeat: FLASH_REPEAT,
			yoyo: true,
			onComplete: () => destroy(marks),
		});
	}

	private draw(): void {
		this.scene.tweens.killTweensOf(this.banner);
		destroy(this.banner);
		this.banner = [];
		const tip = this.rules.queue.current;
		if (!tip) return;
		const row = hud.layout().boxes.bottomRow;
		const text = makeText(this.scene, { text: line(tip), size: BANNER.size, color: '#3b2614' })
			.setWordWrapWidth(BANNER.width - 2 * BANNER.padX)
			.setDepth(DEPTH.mark + 2)
			.setName('board.tip');
		const height = text.height + 2 * BANNER.padY;
		const y = (row?.y ?? DESIGN_HEIGHT) - BANNER.gap - height / 2;
		text.setPosition(DESIGN_WIDTH / 2, y);
		const plate = this.scene.add
			.graphics()
			.fillStyle(PAPER, 0.96)
			.fillRoundedRect(-BANNER.width / 2, -height / 2, BANNER.width, height, BANNER.radius)
			.lineStyle(4, WOOD)
			.strokeRoundedRect(-BANNER.width / 2, -height / 2, BANNER.width, height, BANNER.radius)
			.setPosition(DESIGN_WIDTH / 2, y)
			.setDepth(DEPTH.mark + 1);
		const still = reduceMotion();
		const frame = isDangerTip(tip) ? this.drawGlow(y, height, still) : null;
		const parts = frame ? [frame, plate, text] : [plate, text];
		this.banner = parts;
		if (still) return;
		for (const part of parts) part.setScale(POP.from);
		this.scene.tweens.add({
			targets: parts,
			scale: 1,
			duration: POP.duration,
			ease: 'Back.easeOut',
		});
	}

	/** The red frame behind the plate; it pulses until the tip goes, or stays still under reduced motion. */
	private drawGlow(y: number, height: number, still: boolean): Phaser.GameObjects.Graphics {
		const frame = this.scene.add
			.graphics()
			.setPosition(DESIGN_WIDTH / 2, y)
			.setDepth(DEPTH.mark + 0.5);
		for (const { pad, width, alpha } of GLOW) {
			frame
				.lineStyle(width, DANGER_RED, alpha)
				.strokeRoundedRect(
					-BANNER.width / 2 - pad,
					-height / 2 - pad,
					BANNER.width + 2 * pad,
					height + 2 * pad,
					BANNER.radius + pad,
				);
		}
		if (!still) {
			this.scene.tweens.add({
				targets: frame,
				alpha: PULSE.low,
				duration: PULSE.duration,
				yoyo: true,
				repeat: -1,
				ease: 'Sine.easeInOut',
			});
		}
		return frame;
	}
}

function line(tip: Tip): string {
	if (tip.key !== 'assist.pieceLost') return t(tip.key);
	return t('assist.pieceLost', { piece: t(`intro.${tip.piece}.title`) });
}
