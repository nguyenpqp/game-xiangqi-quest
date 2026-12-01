import type { GameContext, ScoreRound } from '@zp/nibble';
import { formatNumber } from '@zp/nibble/library/i18n';
import { applyHostCamera } from '@zp/nibble/library/platform';
import { makeText } from '@zp/nibble/library/ui';
import type { IntroArtSlot } from '@zp/nibble/phaser';
import { Scene } from 'phaser';
import { DESIGN_HEIGHT, DESIGN_WIDTH } from '../config/game-config';
import { t } from '../i18n';
import { addPoints, canRevive, loseRound, newRound, revive } from '../logic/round';
import type { Profile } from '../persistence/profile';
import { START_BUTTON, TITLE_WORDMARK } from '../view/art';
import { addBackground } from '../view/core';
import { installDebugHook } from './debug-hook';
import { SCENE_GAME } from './scene-keys';

const CENTER_X = DESIGN_WIDTH / 2;
const CENTER_Y = DESIGN_HEIGHT / 2;
/** The start button art is 300 px wide; a longer label scales down to fit inside it. */
const START_LABEL_MAX_W = 260;
/** A `ctx.seen` id: the how-to card shows on the first round only, across restarts. */
const HOWTO_CARD = 'intro.howto';

/** The how-to card's picture: the +1 button the round asks the player to tap. */
const howtoArt: IntroArtSlot = (scene, box) => {
	const x = box.x + box.width / 2;
	const y = box.y + box.height / 2;
	return scene.add.container(0, 0, [
		scene.add.image(x, y, START_BUTTON),
		makeText(scene, { x, y, text: '+1', size: 48, color: '#1b2433' }),
	]);
};

interface SceneData {
	/** Replay and Restart skip the title. */
	readonly replay?: boolean;
}

/**
 * Hello-world scene in Framework mode: the kit draws the HUD, Settings, Exit, Back, the result with rank and the
 * shake gate, and records the round from `begin` and its handle. The placeholder round (tap for points, "Give up" to
 * lose) exists only so every flow can be played; replace it with your game and keep the reports.
 */
export class GameScene extends Scene {
	private readonly ctx: GameContext<undefined, Profile>;
	private state = newRound();
	private started = false;
	private scoreRound: ScoreRound | null = null;

	constructor(ctx: GameContext<undefined, Profile>) {
		super(SCENE_GAME);
		this.ctx = ctx;
	}

	/** Phaser reuses the scene instance on restart, so every piece of round state is rebuilt here. */
	create(data: SceneData = {}): void {
		applyHostCamera(this);
		this.state = newRound();
		this.started = false;
		this.scoreRound = null;

		addBackground(this, 0x1b2433);
		installDebugHook(this, () => ({
			started: this.started,
			paused: this.ctx.paused,
			best: this.ctx.best,
			gamesPlayed: this.ctx.save.get().gamesPlayed,
			...this.state,
		}));
		if (data.replay) this.startRound();
		else this.showTitle();
	}

	private showTitle(): void {
		this.ctx.menu();
		// Art with words in it: one image per language under one key (`boot.langArt`), never a `currentLang()` branch.
		const title = this.add.image(CENTER_X, 360, TITLE_WORDMARK).setName('title.wordmark');
		const button = this.add.image(CENTER_X, CENTER_Y, START_BUTTON).setName('start');
		const label = makeText(this, {
			x: CENTER_X,
			y: CENTER_Y,
			text: t('title.start'),
			size: 36,
			color: '#1b2433',
			maxWidth: START_LABEL_MAX_W,
		});
		button.setInteractive({ useHandCursor: true });
		button.once('pointerdown', () => {
			title.destroy();
			button.destroy();
			label.destroy();
			this.startRound();
		});
	}

	/** Your game starts here: draw the board, route input to `logic/` and report the score to the round. */
	private startRound(): void {
		this.state = newRound();
		this.started = true;
		const round = this.ctx.begin({ play: () => this.scene.restart({ replay: true }) });
		this.scoreRound = round;

		const button = this.add.image(CENTER_X, CENTER_Y, START_BUTTON).setName('add-point');
		makeText(this, { x: CENTER_X, y: CENTER_Y, text: '+1', size: 48, color: '#1b2433' });
		const score = makeText(this, { x: CENTER_X, y: 360, text: '0', size: 72 }).setName('score');
		button.setInteractive({ useHandCursor: true }).on('pointerdown', () => {
			if (this.state.over) return;
			this.state = addPoints(this.state, 1);
			score.setText(formatNumber(this.state.score));
			round.score(this.state.score);
		});
		makeText(this, { x: CENTER_X, y: 1000, text: t('round.give_up'), size: 40, color: '#ff9b9b' })
			.setName('give-up')
			.setInteractive({ useHandCursor: true })
			.on('pointerdown', () => void this.loseRound());
		// The kit shows it once per player, pausing the round under it; `title` and `text` are keys of `t`.
		void this.ctx.introduce({
			id: HOWTO_CARD,
			title: 'intro.howto.title',
			text: 'intro.howto.text',
			art: howtoArt,
		});
	}

	/** The player lost (out of lives, time up...): offer one revive for a shake, otherwise end the round. */
	private async loseRound(): Promise<void> {
		if (this.state.over) return;
		this.state = loseRound(this.state);
		if (canRevive(this.state)) {
			const taken = await this.ctx.offer({
				task: 'revive',
				origin: 'game_over',
				label: t('reward.revive'),
				onReward: () => {
					this.state = revive(this.state);
				},
			});
			if (taken && !this.state.over) return;
		}
		this.endRound();
	}

	/** The kit saves the best, shows the result with rank and records the round; the game counts its plays in its save. */
	private endRound(): void {
		this.ctx.save.update((s) => ({ ...s, gamesPlayed: s.gamesPlayed + 1 }));
		this.scoreRound?.end();
	}
}
