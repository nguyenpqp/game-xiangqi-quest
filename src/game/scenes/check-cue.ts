import type Phaser from 'phaser';
import { checkAnswers } from '../logic/assist';
import type { Position, Square } from '../logic/xiangqi';
import { pulseRing } from './assists/assist-draw';
import { MARK_COLOR } from './board-draw';

const PULSES = 3;
const TIP_HOLD_MS = 3_000;

type Toast = (text: string, options: { hold: number }) => Promise<void>;

/**
 * While red is to move in check: rings that pulse on the red pieces able to answer it, and a tip. A tap on a red
 * piece with no legal move says that piece cannot help and pulses the rings again.
 */
export class CheckCue {
	private readonly scene: Phaser.Scene;
	private readonly top: number;
	private readonly toast: Toast;
	private shownFor: Position | null = null;
	private answers: Square[] = [];
	private rings: Phaser.GameObjects.GameObject[] = [];
	/** Tips on screen or queued: toasts queue, so taps must not pile up the same one. */
	private readonly toasting = new Set<string>();

	constructor(scene: Phaser.Scene, top: number, toast: Toast) {
		this.scene = scene;
		this.top = top;
		this.toast = toast;
	}

	/** Red is to move in `position`; a Hint or a no-op restore keeps the same position and shows nothing new. */
	show(position: Position): void {
		if (position === this.shownFor) return;
		this.clear();
		this.shownFor = position;
		this.answers = checkAnswers(position);
		if (this.answers.length === 0) return;
		this.pulse();
		this.tip('assist.checkTip');
	}

	/** The player selected a red piece that has no legal move. */
	locked(): void {
		if (this.answers.length === 0) return;
		this.pulse();
		this.tip('assist.checkLocked');
	}

	clear(): void {
		this.destroyRings();
		this.shownFor = null;
		this.answers = [];
	}

	private pulse(): void {
		this.destroyRings();
		this.rings = this.answers.map((sq) => pulseRing(this.scene, sq, this.top, MARK_COLOR, PULSES));
	}

	private destroyRings(): void {
		this.scene.tweens.killTweensOf(this.rings);
		for (const ring of this.rings) ring.destroy();
		this.rings = [];
	}

	private tip(key: string): void {
		if (this.toasting.has(key)) return;
		this.toasting.add(key);
		void this.toast(key, { hold: TIP_HOLD_MS }).finally(() => {
			this.toasting.delete(key);
		});
	}
}
