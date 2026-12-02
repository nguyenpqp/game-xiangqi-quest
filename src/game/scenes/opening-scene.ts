import type { DesignRect, GameContext } from '@zp/nibble';
import { applyHostCamera, designView } from '@zp/nibble/library/platform';
import { makeText } from '@zp/nibble/library/ui';
import { type GameObjects, Scene } from 'phaser';
import { DESIGN_WIDTH, pieceStage, WELCOME_LEVEL } from '../config';
import { t } from '../i18n';
import { addBackground, bakePieces, MAP_BG_IMAGE, pieceFrame, playSfx, SFX } from '../view';
import { installDebugHook } from './debug-hook';
import { SCENE_BOARD, SCENE_MAP, SCENE_OPENING } from './scene-keys';

/** The Seen id of the opening: a launch plays it on its own only while it is unseen. */
export const OPENING_SEEN = 'opening.played';

const INK = 0x1c1410;
const PAPER = 0xf3e6c8;
const SEAL = 0xb3261e;
const GOLD = 0xe8b04a;
const CENTRE_X = DESIGN_WIDTH / 2;
const TITLE_Y = 470;
const CLASH_Y = 800;
const PIECE_SIZE = 190;
/** Start of each beat, in ms from the first frame. */
const AT = { strokes: 400, title: 1300, seal: 2200, pieces: 2300, clash: 2900, end: 5200 } as const;
const FADE_MS = 400;
/** The blot spreads under the pieces; the flung drops fly over them. */
const DEPTH = { blot: 1, piece: 2, drop: 3 } as const;

type OpeningContext = Pick<GameContext, 'seen' | 'menu'>;

/**
 * The welcome's 5 s opening, in ink and paper: the mountain rises, brush strokes paint in, the title appears with a
 * brush wipe, then the red and black Generals clash with an ink splash and a gong. A tap skips it. It hands on to the
 * welcome's board. The first launch plays it, and so does a tap on the welcome's node (`welcome`); any later launch,
 * and a boot that asks for a level, go straight to the map.
 */
export class OpeningScene extends Scene {
	private readonly ctx: OpeningContext;
	private leaving = false;
	private beat = 'start';

	constructor(ctx: OpeningContext) {
		super(SCENE_OPENING);
		this.ctx = ctx;
	}

	create(data: { readonly level?: number; readonly welcome?: boolean } = {}): void {
		if (data.level !== undefined || (!data.welcome && this.ctx.seen.has(OPENING_SEEN))) {
			this.scene.start(SCENE_MAP, data);
			return;
		}
		applyHostCamera(this);
		this.ctx.seen.mark(OPENING_SEEN);
		this.ctx.menu({ hud: false, back: () => this.leave() });
		this.leaving = false;
		this.beat = 'start';
		const view = designView(this);

		addBackground(this, PAPER);
		bakePieces(this, pieceStage(1));
		this.riseMountain(view);
		this.time.delayedCall(AT.strokes, () => this.paintStrokes());
		this.time.delayedCall(AT.title, () => this.revealTitle());
		this.time.delayedCall(AT.seal, () => this.stampSeal());
		this.time.delayedCall(AT.pieces, () => this.clashGenerals());
		this.time.delayedCall(AT.end, () => this.leave());
		makeText(this, {
			x: CENTRE_X,
			y: view.y + view.height - 70,
			text: t('opening.skip'),
			size: 26,
			color: '#6b4a2c',
		}).setAlpha(0.8);
		this.add
			.zone(view.x, view.y, view.width, view.height)
			.setOrigin(0)
			.setName('intro.skip')
			.setInteractive()
			.on('pointerup', () => this.leave());
		this.cameras.main.fadeIn(FADE_MS, 0x1c, 0x14, 0x10);
		installDebugHook(this, () => ({
			scene: SCENE_OPENING,
			beat: this.beat,
			leaving: this.leaving,
		}));
	}

	/** The painting, wider than the view, slides down so the eye climbs toward the peaks. */
	private riseMountain(view: DesignRect): void {
		const bg = this.add.image(CENTRE_X, 0, MAP_BG_IMAGE.key).setOrigin(0.5, 0);
		bg.setScale(Math.max(view.width / bg.width, view.height / bg.height) * 1.25);
		bg.setY(view.y + view.height - bg.displayHeight);
		this.tweens.add({ targets: bg, y: view.y - 40, duration: AT.end, ease: 'Sine.easeOut' });
		this.add.rectangle(view.x, view.y, view.width, view.height, PAPER, 0.3).setOrigin(0);
	}

	/** A wide ink band behind the title and a thin flick under it, each laid down dab by dab. */
	private paintStrokes(): void {
		this.beat = 'strokes';
		this.brush(60, 660, TITLE_Y, 62, 700, 0.88);
		this.time.delayedCall(350, () => this.brush(600, 150, TITLE_Y + 92, 9, 500, 0.75));
	}

	private brush(
		fromX: number,
		toX: number,
		y: number,
		radius: number,
		duration: number,
		alpha: number,
	): void {
		const g = this.add.graphics().fillStyle(INK, alpha);
		let done = 0;
		const dabs = Math.ceil(Math.abs(toX - fromX) / 8);
		this.tweens.addCounter({
			from: 0,
			to: dabs,
			duration,
			ease: 'Cubic.easeOut',
			onUpdate: (tween) => {
				const upTo = Math.floor(tween.getValue() ?? 0);
				for (; done < upTo; done++) {
					const p = done / dabs;
					const x = fromX + (toX - fromX) * p;
					// The brush presses in, then lifts and dries out toward the end of the stroke.
					const r = radius * Math.sin(Math.PI * Math.min(1, 0.15 + p * 0.95)) ** 0.5;
					const wobble = Math.sin(p * 9) * radius * 0.12;
					g.fillCircle(x, y + wobble, Math.max(1, r * (0.9 + Math.random() * 0.2)));
				}
			},
		});
	}

	/** The title appears left to right, as if the brush wrote it. */
	private revealTitle(): void {
		this.beat = 'title';
		const title = makeText(this, {
			x: CENTRE_X,
			y: TITLE_Y,
			text: t('opening.title'),
			size: 74,
			color: '#f6e3bd',
			outline: { color: '#1c1410', px: 4 },
			maxWidth: 600,
		});
		const { width, height } = title.frame;
		title.setCrop(0, 0, 0, height);
		this.tweens.addCounter({
			from: 0,
			to: 1,
			duration: 800,
			ease: 'Sine.easeInOut',
			onUpdate: (tween) => title.setCrop(0, 0, width * (tween.getValue() ?? 1), height),
		});
	}

	/** A red seal pressed under the title's end, the painter's mark. */
	private stampSeal(): void {
		const seal = this.add.container(560, TITLE_Y + 120);
		seal.add([
			this.add.rectangle(0, 0, 70, 70, SEAL).setStrokeStyle(4, 0x7a120c),
			makeText(this, { text: t('opening.seal'), size: 46, color: '#fbe9d0' }),
		]);
		seal.setScale(1.8).setAlpha(0).setAngle(-8);
		this.tweens.add({ targets: seal, scale: 1, alpha: 1, duration: 260, ease: 'Back.easeOut' });
	}

	private clashGenerals(): void {
		this.beat = 'pieces';
		const stage = pieceStage(1);
		const piece = (side: 'red' | 'black', fromX: number, fromY: number): GameObjects.Image =>
			this.add
				.image(fromX, fromY, pieceFrame({ side, kind: 'general' }, stage))
				.setDisplaySize(PIECE_SIZE, PIECE_SIZE)
				.setDepth(DEPTH.piece);
		const red = piece('red', -160, CLASH_Y + 300);
		const black = piece('black', DESIGN_WIDTH + 160, CLASH_Y - 300);
		const meet = AT.clash - AT.pieces;
		for (const [image, side] of [
			[red, -1],
			[black, 1],
		] as const) {
			this.tweens.add({
				targets: image,
				x: CENTRE_X + side * PIECE_SIZE * 0.42,
				y: CLASH_Y,
				angle: -side * 360,
				duration: meet,
				ease: 'Cubic.easeIn',
			});
		}
		this.time.delayedCall(meet, () => this.clash(red, black));
	}

	private clash(red: GameObjects.Image, black: GameObjects.Image): void {
		this.beat = 'clash';
		playSfx(SFX.check);
		this.cameras.main.shake(260, 0.012);
		this.splash();
		for (const [image, dx] of [
			[red, -110],
			[black, 110],
		] as const) {
			this.tweens.add({ targets: image, x: image.x + dx, duration: 420, ease: 'Back.easeOut' });
		}
	}

	/**
	 * The clash: a white flash, a gold and a red shock ring, ink blots that bloom and fade away, and drops flung outward.
	 * Nothing stays on the paper, so the title is all that remains.
	 */
	private splash(): void {
		const view = designView(this);
		const flash = this.add
			.rectangle(
				view.x + view.width / 2,
				view.y + view.height / 2,
				view.width,
				view.height,
				0xffffff,
				0.85,
			)
			.setDepth(DEPTH.drop);
		this.tweens.add({ targets: flash, alpha: 0, duration: 280, onComplete: () => flash.destroy() });
		for (const [color, delay] of [
			[GOLD, 0],
			[SEAL, 120],
		] as const) {
			const ring = this.add
				.circle(CENTRE_X, CLASH_Y, 30)
				.setStrokeStyle(8, color, 1)
				.setDepth(DEPTH.drop);
			this.tweens.add({
				targets: ring,
				scale: 9,
				alpha: 0,
				delay,
				duration: 700,
				ease: 'Cubic.easeOut',
				onComplete: () => ring.destroy(),
			});
		}
		for (let i = 0; i < 7; i++) {
			const angle = Math.random() * Math.PI * 2;
			const off = Math.random() * 40;
			const blot = this.add
				.circle(
					CENTRE_X + Math.cos(angle) * off,
					CLASH_Y + Math.sin(angle) * off,
					18 + Math.random() * 18,
					INK,
					0.7,
				)
				.setDepth(DEPTH.blot);
			this.tweens.add({
				targets: blot,
				scale: 2.5 + Math.random() * 1.5,
				alpha: 0,
				duration: 800 + Math.random() * 300,
				ease: 'Cubic.easeOut',
				onComplete: () => blot.destroy(),
			});
		}
		const drops = 16;
		for (let i = 0; i < drops; i++) {
			const angle = (Math.PI * 2 * i) / drops + Math.random() * 0.3;
			const reach = 140 + Math.random() * 160;
			const drop = this.add
				.circle(CENTRE_X, CLASH_Y, 6 + Math.random() * 12, i % 4 === 0 ? GOLD : INK, 0.9)
				.setDepth(DEPTH.drop);
			this.tweens.add({
				targets: drop,
				x: CENTRE_X + Math.cos(angle) * reach,
				y: CLASH_Y + Math.sin(angle) * reach,
				scale: 0.4,
				alpha: 0,
				duration: 600 + Math.random() * 300,
				ease: 'Cubic.easeOut',
				onComplete: () => drop.destroy(),
			});
		}
	}

	private leave(): void {
		if (this.leaving) return;
		this.leaving = true;
		this.beat = 'leaving';
		this.cameras.main.fadeOut(FADE_MS, 0x1c, 0x14, 0x10);
		this.cameras.main.once('camerafadeoutcomplete', () =>
			this.scene.start(SCENE_BOARD, { level: WELCOME_LEVEL.id }),
		);
	}
}
