import type { GameContext } from '@zp/nibble';
import { applyHostCamera, designView, safeView } from '@zp/nibble/library/platform';
import { makeButton, uiKey } from '@zp/nibble/library/ui';
import { nudge } from '@zp/nibble/phaser';
import { type GameObjects, type Input, Scene } from 'phaser';
import { playSfx, SFX } from '../view';
import { installDebugHook } from './debug-hook';
import { isOpen, levelOfNode } from './level-route';
import { type Block, drawBackground, drawNodes, drawPath } from './map-draw';
import { clampOffset, focusOffset, SEGMENT_COUNT, segmentSpan } from './map-layout';
import { SCENE_BOARD, SCENE_MAP } from './scene-keys';

/** Design px a finger must travel before a touch is a scroll and not a tap on a node. */
const DRAG_SLOP = 10;
/** Share of the scroll speed kept each frame after the finger lifts, and the speed below which it stops. */
const FRICTION = 0.92;
const MIN_SPEED = 0.1;
/** Rows beyond the view that stay drawn, so a block never pops in at the edge. */
const VIEW_MARGIN = 150;

/** Gap from the safe area's edge to the Home and Settings buttons. */
const EDGE = 16;
/** Above the path and the nodes. */
const DEPTH_BUTTONS = 10;
/** The kit HUD's button size, so the map's Home and Settings match the board's. */
const BUTTON_SIZE = 72;
/** A wood disc behind the kit's white icons, which the pale map would wash out. */
const PLATE = { color: 0x6b3f1f, alpha: 0.85, rim: 0xf6e3bd, radius: 44 } as const;

type MapContext = Pick<GameContext, 'menu' | 'progress' | 'buttons' | 'home' | 'settings'>;

interface Pinned {
	readonly object: GameObjects.Container;
	readonly side: 'left' | 'right';
}

/** The level map the game opens on: a vertical path of nodes that scrolls, drawn only near the view. */
export class MapScene extends Scene {
	private readonly ctx: MapContext;
	private blocks: Block[] = [];
	private pinned: Pinned[] = [];
	private baseScroll = 0;
	private offset = 0;
	private speed = 0;
	private downAt: number | null = null;
	private dragged = false;

	constructor(ctx: MapContext) {
		super(SCENE_MAP);
		this.ctx = ctx;
	}

	/** Phaser reuses the scene on every return to the map, so every field is rebuilt here. */
	create(data: { readonly level?: number } = {}): void {
		if (data.level !== undefined) {
			this.scene.start(SCENE_BOARD, { level: data.level });
			return;
		}
		applyHostCamera(this);
		this.ctx.menu({ hud: false });
		this.baseScroll = this.cameras.main.scrollY;
		this.speed = 0;
		this.downAt = null;
		this.dragged = false;

		const progress = this.ctx.progress;
		this.blocks = drawBackground(this);
		for (let segment = 0; segment < SEGMENT_COUNT; segment++) {
			const { top, bottom } = segmentSpan(segment);
			const path = drawPath(this, segment);
			const nodes = drawNodes(this, segment, progress, (id, node) => this.tap(id, node));
			this.blocks.push({ top, bottom, object: path }, { top, bottom, object: nodes });
		}
		this.pinned = this.drawButtons();
		this.scrollTo(focusOffset(progress.next));
		this.input.on('pointerdown', (p: Input.Pointer) => this.press(p));
		this.input.on('pointermove', (p: Input.Pointer) => this.drag(p));
		this.input.on('pointerup', () => {
			this.downAt = null;
		});
		this.input.on('wheel', (_p: Input.Pointer, _o: unknown, _x: number, dy: number) =>
			this.scrollTo(this.offset + dy),
		);
		installDebugHook(this, () => this.describe());
	}

	/** The kit draws no HUD here, so the map draws the Home and Settings the Console allows, in the kit's HUD art. */
	private drawButtons(): Pinned[] {
		const { buttons } = this.ctx;
		const make = (
			key: 'map.home' | 'map.settings',
			file: 'btnHome' | 'btnSetting',
			side: Pinned['side'],
			run: () => void,
		): Pinned => {
			const texture = uiKey('hud', file);
			const source = this.textures.get(texture).getSourceImage();
			const button = makeButton(this, {
				texture,
				scale: BUTTON_SIZE / Math.max(source.width, source.height),
				onClick: () => {
					if (this.dragged) return;
					playSfx(SFX.tap);
					run();
				},
			});
			button.hit.setName(key);
			const plate = this.add
				.circle(0, 0, PLATE.radius / button.root.scale, PLATE.color, PLATE.alpha)
				.setStrokeStyle(3 / button.root.scale, PLATE.rim);
			button.root.addAt(plate, 0);
			return { object: button.root.setDepth(DEPTH_BUTTONS), side };
		};
		return [
			...(buttons.home ? [make('map.home', 'btnHome', 'left', () => this.ctx.home())] : []),
			...(buttons.settings
				? [make('map.settings', 'btnSetting', 'right', () => this.ctx.settings())]
				: []),
		];
	}

	override update(): void {
		if (this.downAt !== null || Math.abs(this.speed) < MIN_SPEED) return;
		this.scrollTo(this.offset + this.speed);
		this.speed *= FRICTION;
	}

	private press(p: Input.Pointer): void {
		this.downAt = p.y;
		this.dragged = false;
		this.speed = 0;
	}

	private drag(p: Input.Pointer): void {
		if (this.downAt === null || !p.isDown) return;
		const zoom = this.cameras.main.zoom;
		if (Math.abs(p.y - this.downAt) / zoom > DRAG_SLOP) this.dragged = true;
		if (!this.dragged) return;
		this.speed = (p.prevPosition.y - p.y) / zoom;
		this.scrollTo(this.offset + this.speed);
	}

	/** A tap on a node starts its level; a locked node shakes; the end of a scroll is no tap. */
	private tap(id: number, node: GameObjects.Image): void {
		if (this.dragged) return;
		const { next } = this.ctx.progress;
		if (!isOpen(id, next)) nudge(this, node);
		else this.scene.start(SCENE_BOARD, { level: levelOfNode(id, next) });
	}

	private scrollTo(offset: number): void {
		this.offset = clampOffset(offset);
		this.cameras.main.scrollY = this.baseScroll + this.offset;
		const view = designView(this);
		const top = view.y - VIEW_MARGIN;
		const bottom = view.y + view.height + VIEW_MARGIN;
		const safe = safeView(this);
		for (const { object, side } of this.pinned) {
			const inset = EDGE + BUTTON_SIZE / 2;
			object.setPosition(
				side === 'left' ? safe.x + inset : safe.x + safe.width - inset,
				safe.y + inset,
			);
		}
		for (const block of this.blocks) {
			block.object.setVisible(block.bottom >= top && block.top <= bottom);
		}
	}

	private describe(): unknown {
		const { next } = this.ctx.progress;
		return {
			scene: SCENE_MAP,
			next,
			offset: this.offset,
			shown: this.blocks.filter((b) => b.object.visible).length,
			blocks: this.blocks.length,
		};
	}
}
