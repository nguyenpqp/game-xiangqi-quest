import type { GameContext } from '@zp/nibble';
import { applyHostCamera, designView, safeView } from '@zp/nibble/library/platform';
import { nudge } from '@zp/nibble/phaser';
import { type GameObjects, type Input, Scene } from 'phaser';
import { levelById, sagaStanding, TOUCH_FX } from '../config';
import type { Profile } from '../persistence';
import { installDebugHook } from './debug-hook';
import { isOpen, levelOfNode, resumeNode } from './level-route';
import { MapAmbience } from './map-ambience';
import { drawButtons, type Pinned, placeButtons } from './map-buttons';
import { BossCutscene } from './map-cutscene';
import { drawNodes, drawPath, type MapNode } from './map-draw';
import { cutsceneSeenId, type Journey, markerNode, openingFocus, planJourney } from './map-journey';
import { clampOffset, focusOffset, SEGMENT_COUNT, segmentSpan, WELCOME_NODE } from './map-layout';
import { type Block, drawBackground, drawRegions } from './map-regions';
import { drawStanding, placeStanding } from './map-standing';
import type { StoneTap } from './map-stone';
import { MapMarker } from './map-walk';
import { keptRound } from './match-round';
import { warmResult } from './result-jump-art';
import { sagaProgress } from './saga-progress';
import { SCENE_BOARD, SCENE_MAP, SCENE_OPENING, SCENE_RULEBOOK } from './scene-keys';

const THEN_DELAY_MS = 400;

/** Share of the scroll speed kept each frame after the finger lifts, and the speed below which it stops. */
const FRICTION = 0.92;
const MIN_SPEED = 0.1;
/** Rows beyond the view that stay drawn, so a block never pops in at the edge. */
const VIEW_MARGIN = 150;

type MapContext = Pick<
	GameContext<undefined, Profile>,
	'menu' | 'progress' | 'buttons' | 'home' | 'settings' | 'seen' | 'save'
>;

export class MapScene extends Scene {
	private readonly ctx: MapContext;
	private blocks: Block[] = [];
	private pinned: Pinned[] = [];
	private standing: GameObjects.Container | null = null;
	private ambience: MapAmbience | null = null;
	private baseScroll = 0;
	private offset = 0;
	private speed = 0;
	private downAt: number | null = null;
	private dragged = false;
	private phase: 'idle' | 'cutscene' | 'walking' | 'leaving' = 'idle';
	/** The level Next asked for: it starts once the walk ends. */
	private playAfter: number | null = null;
	private marker: MapMarker | null = null;
	private cutscene: BossCutscene | null = null;
	/** The next level the map showed last; kept across scene restarts, so a return after a win can walk. */
	private shownNext: number | null = null;

	constructor(ctx: MapContext) {
		super(SCENE_MAP);
		this.ctx = ctx;
	}

	/**
	 * Phaser reuses the scene on every return to the map, so every field is rebuilt here. `walkFrom` is the node the
	 * marker walks from at once: the welcome's, after its first win.
	 */
	create(
		data: { readonly level?: number; readonly playAfter?: number; readonly walkFrom?: number } = {},
	): void {
		this.playAfter = data.playAfter ?? null;
		if (data.level !== undefined) {
			this.shownNext = sagaProgress(this.ctx).next;
			this.scene.start(SCENE_BOARD, { level: data.level });
			return;
		}
		applyHostCamera(this);
		this.ctx.menu({ hud: false });
		this.baseScroll = this.cameras.main.scrollY;
		this.speed = 0;
		this.downAt = null;
		this.dragged = false;

		const progress = sagaProgress(this.ctx);
		const here = markerNode(progress.next, (id) => this.ctx.seen.has(id));
		const mapProgress = {
			next: progress.next,
			stars: (id: number) => progress.stars(id),
			resume: this.resume(progress.next),
		};
		const { blocks, bg } = drawBackground(this);
		this.ambience = new MapAmbience(this, bg);
		this.blocks = [...blocks, ...drawRegions(this, bg.scale)];
		const nodes = new Map<number, MapNode>();
		for (let segment = 0; segment < SEGMENT_COUNT; segment++) {
			const { top, bottom } = segmentSpan(segment);
			const path = drawPath(this, segment);
			const drawn = drawNodes(this, segment, mapProgress, here, (id, face) => this.tap(id, face));
			for (const [id, node] of drawn.nodes) nodes.set(id, node);
			this.blocks.push({ top, bottom, object: path }, { top, bottom, object: drawn.box });
		}
		this.pinned = drawButtons(
			this,
			this.ctx,
			() => this.dragged || this.phase === 'leaving',
			() => this.openRulebook(),
		);
		this.standing = drawStanding(
			this,
			sagaStanding(progress.next, (id) => progress.stars(id)),
		);
		this.journey(nodes, here, data.walkFrom);
		this.input.on('pointerdown', (p: Input.Pointer) => this.press(p));
		this.input.on('pointermove', (p: Input.Pointer) => this.drag(p));
		this.input.on('pointerup', () => {
			this.downAt = null;
		});
		this.input.on('wheel', (_p: Input.Pointer, _o: unknown, _x: number, dy: number) => {
			if (this.phase === 'idle') this.scrollTo(this.offset + dy);
		});
		installDebugHook(this, () => this.describe());
		warmResult(this);
	}

	override update(): void {
		if (this.downAt !== null || Math.abs(this.speed) < MIN_SPEED) return;
		this.scrollTo(this.offset + this.speed);
		this.speed *= FRICTION;
	}

	/** After a boss, its scene; after a win, the marker's walk to the node just opened; else the marker waits. */
	private journey(nodes: ReadonlyMap<number, MapNode>, here: number, walkFrom?: number): void {
		const { next } = sagaProgress(this.ctx);
		const plan: Journey =
			walkFrom === undefined
				? planJourney(this.shownNext, next, (id) => this.ctx.seen.has(id))
				: { cutscene: null, walkFrom };
		this.shownNext = next;
		const start = plan.walkFrom ?? here;
		const marker = new MapMarker(this, start, nodes);
		this.marker = marker;
		const focus = focusOffset(openingFocus(plan, here, this.playAfter));
		this.scrollTo(focus);
		const walk = () => {
			this.cutscene = null;
			this.scrollTo(this.offset);
			if (plan.walkFrom === null) {
				this.idle();
				return;
			}
			this.phase = 'walking';
			void marker
				.walk(this, plan.walkFrom, (u) => this.scrollTo(focusOffset(u)))
				.then(() => this.idle());
		};
		if (plan.cutscene === null) {
			walk();
			return;
		}
		this.ctx.seen.mark(cutsceneSeenId(plan.cutscene));
		this.phase = 'cutscene';
		this.cutscene = new BossCutscene(this, plan.cutscene, focus, (o) => this.scrollTo(o), walk);
		this.scrollTo(this.offset);
	}

	private idle(): void {
		this.phase = 'idle';
		const level = this.playAfter;
		if (level === null) return;
		this.playAfter = null;
		this.time.delayedCall(THEN_DELAY_MS, () => this.scene.start(SCENE_BOARD, { level }));
	}

	private press(p: Input.Pointer): void {
		if (this.phase !== 'idle') return;
		this.downAt = p.y;
		this.dragged = false;
		this.speed = 0;
	}

	private drag(p: Input.Pointer): void {
		if (this.downAt === null || !p.isDown) return;
		const zoom = this.cameras.main.zoom;
		if (Math.abs(p.y - this.downAt) / zoom > TOUCH_FX.dragSlop) this.dragged = true;
		if (!this.dragged) return;
		this.speed = (p.prevPosition.y - p.y) / zoom;
		this.scrollTo(this.offset + this.speed);
	}

	private tap(id: number, stone: StoneTap): void {
		if (this.dragged || this.phase !== 'idle') return;
		stone.puff();
		const { next } = sagaProgress(this.ctx);
		if (!isOpen(id, next)) {
			nudge(this, stone.body);
			return;
		}
		this.phase = 'leaving';
		const level = levelOfNode(id, next);
		this.time.delayedCall(TOUCH_FX.leaveMs, () =>
			// The welcome replays whole: the opening, then its board.
			id === WELCOME_NODE
				? this.scene.start(SCENE_OPENING, { welcome: true })
				: this.scene.start(SCENE_BOARD, { level }),
		);
	}

	private openRulebook(): void {
		if (this.phase !== 'idle') return;
		this.phase = 'leaving';
		this.time.delayedCall(TOUCH_FX.leaveMs, () => this.scene.start(SCENE_RULEBOOK));
	}

	private scrollTo(offset: number): void {
		this.offset = clampOffset(offset);
		this.cameras.main.scrollY = this.baseScroll + this.offset;
		const view = designView(this);
		this.cutscene?.follow(view);
		const top = view.y - VIEW_MARGIN;
		const bottom = view.y + view.height + VIEW_MARGIN;
		const safe = safeView(this);
		placeButtons(this.pinned, safe);
		if (this.standing) placeStanding(this.standing, safe);
		this.ambience?.follow(view, this.offset);
		// The boss scene frames one chapter: a later chapter's title would hang half under the pinned scroll.
		const lastTitle = this.cutscene?.opens ?? Infinity;
		for (const block of this.blocks) {
			const near = block.bottom >= top && block.top <= bottom;
			const later = block.titleOf !== undefined && block.titleOf > lastTitle;
			block.object.setVisible(near && !later);
		}
	}

	/** "Continue" only over a kept game that loads: one from another build starts new, so it gets no label. */
	private resume(next: number): number | null {
		const id = this.ctx.save.get().game?.level ?? null;
		const node = resumeNode(id, next);
		// The replay costs a move generation per ply: only a node a tap would resume pays it.
		const level = node === null || id === null ? undefined : levelById(id);
		return level && keptRound(this.ctx, level) ? node : null;
	}

	private describe(): unknown {
		const progress = sagaProgress(this.ctx);
		const { next } = progress;
		return {
			scene: SCENE_MAP,
			next,
			phase: this.phase,
			marker: this.marker?.node ?? null,
			offset: this.offset,
			standing: sagaStanding(next, (id) => progress.stars(id)),
			resume: this.resume(next),
			shown: this.blocks.filter((b) => b.object.visible).length,
			blocks: this.blocks.length,
		};
	}
}
