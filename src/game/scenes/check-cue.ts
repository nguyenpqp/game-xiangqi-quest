import type Phaser from 'phaser';
import { checkAnswers, type Tip } from '../logic/assist';
import type { RoundState } from '../logic/round-state';
import type { Position, Square } from '../logic/xiangqi';
import { pulseRing } from './assists/assist-draw';
import { MARK_COLOR } from './board-draw';

const PULSES = 3;

type Say = (tip: Tip, urgent?: boolean) => void;

/**
 * While red is to move in check: rings that pulse on the red pieces able to answer it, and a tip. A tap on a red
 * piece with no allowed move says that piece cannot help and pulses the rings again.
 */
export class CheckCue {
	private readonly scene: Phaser.Scene;
	private readonly top: number;
	private readonly say: Say;
	private shownFor: Position | null = null;
	private answers: Square[] = [];
	private rings: Phaser.GameObjects.GameObject[] = [];

	constructor(scene: Phaser.Scene, top: number, say: Say) {
		this.scene = scene;
		this.top = top;
		this.say = say;
	}

	/** Red is to move in `state`; a Hint or a no-op restore keeps the same position and shows nothing new. */
	show(state: RoundState): void {
		if (state.position === this.shownFor) return;
		this.clear();
		this.shownFor = state.position;
		this.answers = checkAnswers(state);
		if (this.answers.length === 0) return;
		this.pulse();
		this.say({ key: 'assist.checkTip' });
	}

	/** The player selected a red piece that has no allowed move; `quiet` when another tip says why. */
	locked(quiet = false): void {
		if (this.answers.length === 0) return;
		this.pulse();
		if (!quiet) this.say({ key: 'assist.checkLocked' }, true);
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
}
