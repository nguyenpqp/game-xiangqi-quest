import type { GameContext } from '@zp/nibble';
import { applyHostCamera, designView, safeView } from '@zp/nibble/library/platform';
import { makeText } from '@zp/nibble/library/ui';
import { nudge } from '@zp/nibble/phaser';
import { type GameObjects, Scene } from 'phaser';
import {
	CHAPTERS,
	DESIGN_WIDTH,
	isIdea,
	isLearned,
	learnLevelOf,
	PICTURE_STAGE,
	RULES,
	type Rule,
	type RuleId,
	TOUCH_FX,
} from '../config';
import { t } from '../i18n';
import { bakePieces, playSfx, SFX } from '../view';
import { bakeTexture } from './ambience-textures';
import { installDebugHook } from './debug-hook';
import { DragScroll } from './drag-scroll';
import { PAPER_INK, PAPER_RED, RED } from './map-paper';
import { plateButton } from './plate-button';
import { pressSpring, wirePress } from './press-fx';
import {
	type BookRow,
	chapterHeading,
	ideasHeading,
	learnedCard,
	lockedCard,
} from './rulebook-card';
import { sagaProgress } from './saga-progress';
import { SCENE_BOARD, SCENE_MAP, SCENE_RULEBOOK } from './scene-keys';

const BACKGROUND = 0xf3e3c3;
/** The pinned band at the top: Back, the title and the count; the list scrolls under it. */
const HEADER = 128;
const ROW_GAP = 14;
const BOTTOM_PAD = 40;
const EDGE = 16;
const BACK_SIZE = 44;
const BACK_ARROW = 'rulebook/back';
/** Rows beyond the view that stay drawn, so a card never pops in at the edge. */
const VIEW_MARGIN = 150;
/** The rules of the game the header counts; the ideas after them are good play, not rules. */
const GAME_RULES = RULES.filter((r) => !isIdea(r.id));
/** The chapters that teach a rule or an idea: A whole game teaches neither, so it has no page. */
const PAGES = CHAPTERS.filter((c) => RULES.some((r) => r.topic === c.topic));
/** The chapter whose heading the Ideas heading goes above. */
const FIRST_IDEAS = CHAPTERS.find((c) => RULES.some((r) => r.topic === c.topic && isIdea(r.id)));

type RulebookContext = Pick<GameContext, 'menu' | 'progress'>;

/**
 * Every rule of the saga by chapter: a learned one shows its diagram and replays its learn level on a tap; one not
 * learned yet is greyed and names the chapter that teaches it. Back returns to the map.
 */
export class RulebookScene extends Scene {
	private readonly ctx: RulebookContext;
	private header: GameObjects.Container | null = null;
	private rows: {
		readonly top: number;
		readonly bottom: number;
		readonly object: GameObjects.Container;
	}[] = [];
	private learned = new Set<RuleId>();
	/** The safe area's top at scroll 0; the header follows it down as the list scrolls. */
	private safeTop = 0;
	private baseScroll = 0;
	private offset = 0;
	private maxOffset = 0;
	private scroll: DragScroll | null = null;
	private leaving = false;

	constructor(ctx: RulebookContext) {
		super(SCENE_RULEBOOK);
		this.ctx = ctx;
	}

	/** Phaser reuses the scene on every visit, so every field is rebuilt here. */
	create(): void {
		applyHostCamera(this);
		this.ctx.menu({ hud: false, back: () => this.leave() });
		this.cameras.main.setBackgroundColor(BACKGROUND);
		bakePieces(this, PICTURE_STAGE);
		this.baseScroll = this.cameras.main.scrollY;
		this.offset = 0;
		this.leaving = false;
		const cleared = (level: number): boolean => sagaProgress(this.ctx).cleared(level);
		this.learned = new Set(RULES.filter((r) => isLearned(r.id, cleared)).map((r) => r.id));

		const safe = safeView(this);
		this.safeTop = safe.y;
		this.rows = [];
		let y = safe.y + HEADER + ROW_GAP;
		for (const chapter of PAGES) {
			for (const row of [
				...(chapter === FIRST_IDEAS ? [ideasHeading(this)] : []),
				chapterHeading(this, chapter),
				...RULES.filter((r) => r.topic === chapter.topic).map((rule) => this.ruleRow(rule)),
			]) {
				row.object.setPosition(DESIGN_WIDTH / 2, y + row.height / 2);
				this.rows.push({ top: y, bottom: y + row.height, object: row.object });
				y += row.height + ROW_GAP;
			}
		}
		this.maxOffset = Math.max(0, y + BOTTOM_PAD - (safe.y + safe.height));
		this.header = this.drawHeader();

		this.scroll = new DragScroll(this, (dy) => this.scrollTo(this.offset + dy));
		installDebugHook(this, () => this.describe());
		this.scrollTo(0);
	}

	override update(): void {
		this.scroll?.update();
	}

	private ruleRow(rule: Rule): BookRow {
		const level = learnLevelOf(rule.id);
		const learned = this.learned.has(rule.id);
		const row = learned ? learnedCard(this, rule, level) : lockedCard(this, rule);
		if (!row.card) return row;
		const { look, hit } = row.card;
		const spring = pressSpring(this, look);
		wirePress(this, hit, spring);
		hit.on('pointerup', () => {
			if (this.scroll?.dragged || this.leaving) return;
			if (!learned) {
				nudge(this, look);
				return;
			}
			playSfx(SFX.tap);
			this.leaving = true;
			this.time.delayedCall(TOUCH_FX.leaveMs, () => this.scene.start(SCENE_BOARD, { level }));
		});
		return row;
	}

	private drawHeader(): GameObjects.Container {
		// Interactive and tall enough to cover the notch, so a card scrolled under it never takes a tap.
		const band = this.add
			.rectangle(DESIGN_WIDTH / 2, HEADER / 2 - 500, DESIGN_WIDTH * 4, HEADER + 1000, BACKGROUND)
			.setInteractive();
		const rule = this.add.rectangle(DESIGN_WIDTH / 2, HEADER, DESIGN_WIDTH * 4, 3, RED, 0.7);
		const back = plateButton(this, {
			name: 'rulebook.back',
			texture: backArrow(this),
			size: BACK_SIZE,
			blocked: () => this.leaving,
			run: () => this.leave(),
		}).setPosition(safeView(this).x + EDGE + 44, HEADER / 2);
		const title = makeText(this, {
			x: DESIGN_WIDTH / 2,
			y: HEADER * 0.36,
			text: t('rulebook.title'),
			size: 40,
			color: PAPER_RED,
			maxWidth: DESIGN_WIDTH - 260,
		});
		const count = makeText(this, {
			x: DESIGN_WIDTH / 2,
			y: HEADER * 0.74,
			text: t('rulebook.count', {
				count: GAME_RULES.filter((r) => this.learned.has(r.id)).length,
				max: GAME_RULES.length,
			}),
			size: 22,
			color: PAPER_INK,
			maxWidth: DESIGN_WIDTH - 260,
		});
		return this.add.container(0, 0, [band, rule, back, title, count]).setDepth(10);
	}

	private scrollTo(offset: number): void {
		this.offset = Math.min(this.maxOffset, Math.max(0, offset));
		this.cameras.main.scrollY = this.baseScroll + this.offset;
		this.header?.setPosition(0, this.safeTop + this.offset);
		const view = designView(this);
		for (const row of this.rows) {
			row.object.setVisible(
				row.bottom >= view.y - VIEW_MARGIN && row.top <= view.y + view.height + VIEW_MARGIN,
			);
		}
	}

	private leave(): void {
		if (this.leaving) return;
		this.leaving = true;
		this.scene.start(SCENE_MAP, {});
	}

	private describe(): unknown {
		return {
			scene: SCENE_RULEBOOK,
			learned: [...this.learned],
			locked: RULES.filter((r) => !this.learned.has(r.id)).map((r) => r.id),
			offset: this.offset,
			maxOffset: this.maxOffset,
		};
	}
}

/** A white arrow pointing left, for the Back button's wood plate. */
function backArrow(scene: Scene): string {
	const s = BACK_SIZE;
	return bakeTexture(scene, BACK_ARROW, s, s, (g) => {
		g.fillStyle(0xffffff)
			.fillTriangle(2, s / 2, s * 0.48, 4, s * 0.48, s - 4)
			.fillRect(s * 0.4, s / 2 - 7, s * 0.58, 14);
	});
}
