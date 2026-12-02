import { createTutorialDim, makeText } from '@zp/nibble/library/ui';
import type Phaser from 'phaser';
import { DESIGN_WIDTH, type Level, pieceStage } from '../../config';
import { t } from '../../i18n';
import { cardTopic, goalBrief, goalSquares, TOPIC_SEP } from '../../logic/goal';
import type { Position } from '../../logic/xiangqi';
import { BOARD_HEIGHT, pieceFrame, pointOf } from '../../view';
import { drawFlag } from '../goal-flag';

/** Above the board, its marks and the booster row. */
const DEPTH = { dim: 900, flag: 901, card: 902 };
const DIM_OPACITY = 128;
const CARD = { width: 620, fill: 0xf6e7c8, edge: 0x8a5a2b, radius: 28, pad: 28, gap: 14 };
const ART_SIZE = 120;
const BOUNCE = { lift: 16, duration: 380 };

/**
 * The goal card: over a light dim, the target's art, the level's lesson or an endgame's bot level on one small line,
 * the goal in one big line with its move limit, and red flags that bounce on the squares the goal points at. It sits
 * in the board's half away from them. A tap anywhere closes it and resolves; a tap's release from the screen before
 * (the map's node, Replay) does not.
 */
export function showGoalCard(
	scene: Phaser.Scene,
	level: Level,
	position: Position,
	top: number,
): Promise<void> {
	const squares = goalSquares(level.goal, position);
	const flags = squares.map((sq) => {
		const flag = drawFlag(scene, sq, top, position.board[sq] !== null).setDepth(DEPTH.flag);
		scene.tweens.add({
			targets: flag,
			y: flag.y - BOUNCE.lift,
			duration: BOUNCE.duration,
			yoyo: true,
			repeat: -1,
			ease: 'Quad.Out',
		});
		return flag;
	});
	const meanY = squares.reduce((sum, sq) => sum + pointOf(sq, top).y, 0) / squares.length;
	const upper = meanY < top + BOARD_HEIGHT / 2;
	const cardY = top + BOARD_HEIGHT * (upper ? 0.7 : 0.3);

	const target = squares.length === 1 ? position.board[squares[0] as number] : null;
	const art = target ? scene.add.image(0, 0, pieceFrame(target, pieceStage(level.id))) : null;
	art?.setDisplaySize(ART_SIZE, ART_SIZE);
	const brief = goalBrief(level, position);
	const line = makeText(scene, { text: brief, size: 46, color: '#3b2614' });
	line.setWordWrapWidth(CARD.width - CARD.pad * 2);
	const topic = cardTopic(level);
	const topicLine = topic ? makeText(scene, { text: topic, size: 30, color: '#8a5a2b' }) : null;
	const inner = CARD.width - CARD.pad * 2;
	// A review's rules too long for one line go one to a line, so no rule name is cut in two.
	if (topicLine && topicLine.width > inner)
		topicLine.setText(topicLine.text.replaceAll(TOPIC_SEP, `${TOPIC_SEP.trimEnd()}\n`));
	// What is still too wide shrinks rather than wraps.
	if (topicLine) topicLine.setScale(Math.min(1, inner / topicLine.width));
	const start = makeText(scene, { text: t('board.goalCard.start'), size: 28, color: '#a8321e' });

	const artH = art ? ART_SIZE + CARD.gap : 0;
	const topicH = topicLine ? topicLine.displayHeight + CARD.gap : 0;
	const height = CARD.pad * 2 + artH + topicH + line.height + CARD.gap + start.height;
	const cardTop = -height / 2 + CARD.pad;
	art?.setY(cardTop + ART_SIZE / 2);
	topicLine?.setY(cardTop + artH + topicLine.displayHeight / 2);
	line.setY(cardTop + artH + topicH + line.height / 2);
	start.setY(cardTop + artH + topicH + line.height + CARD.gap + start.height / 2);
	const left = -CARD.width / 2;
	const panel = scene.add.graphics();
	panel.fillStyle(CARD.fill).fillRoundedRect(left, -height / 2, CARD.width, height, CARD.radius);
	panel
		.lineStyle(5, CARD.edge)
		.strokeRoundedRect(left, -height / 2, CARD.width, height, CARD.radius);
	const card = scene.add.container(DESIGN_WIDTH / 2, cardY, [
		panel,
		...(art ? [art] : []),
		...(topicLine ? [topicLine] : []),
		line,
		start,
	]);
	card.setDepth(DEPTH.card).setScale(0.85).setAlpha(0);
	scene.tweens.add({ targets: card, scale: 1, alpha: 1, duration: 260, ease: 'Back.Out' });
	scene.tweens.add({ targets: start, alpha: 0.4, duration: 700, yoyo: true, repeat: -1 });

	return new Promise((resolve) => {
		let pressed = false;
		const dim = createTutorialDim(scene, 'board.goal-card', DIM_OPACITY, () => {
			if (!pressed) return;
			dim.destroy();
			scene.tweens.killTweensOf([card, start, ...flags]);
			for (const part of [card, ...flags]) part.destroy();
			resolve();
		});
		dim.setDepth(DEPTH.dim).on('pointerdown', () => {
			pressed = true;
		});
	});
}
