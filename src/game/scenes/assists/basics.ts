import type { DesignPoint, DesignRect, Note, Tutorial, TutorialObject } from '@zp/nibble';
import type Phaser from 'phaser';
import type { Position, Side, Square } from '../../logic/xiangqi';
import { cellRect } from './assist-draw';
import { centre } from './booster-lesson';
import { BASICS } from './owned-guidance';
import type { BoardRound } from './round-assists';

/** Above the board's cell zones, so a tap in a hole passes the step and selects nothing. */
const CATCH_DEPTH = 1000;
/** Room around the goal line and the moves counter in their hole. */
const PAD = 12;

interface Step {
	readonly holes: readonly DesignRect[];
	readonly hand?: DesignPoint | undefined;
	readonly tip: Note;
}

function squaresOf(position: Position, side: Side): Square[] {
	return position.board.flatMap((piece, sq) => (piece?.side === side ? [sq] : []));
}

/** One rect around all of `objects`. */
function around(objects: readonly TutorialObject[]): DesignRect {
	const rects = objects.map((o) => o.getBounds());
	const x = Math.min(...rects.map((r) => r.x));
	const y = Math.min(...rects.map((r) => r.y));
	const right = Math.max(...rects.map((r) => r.x + r.width));
	const bottom = Math.max(...rects.map((r) => r.y + r.height));
	return { x: x - PAD, y: y - PAD, width: right - x + PAD * 2, height: bottom - y + PAD * 2 };
}

/**
 * The welcome's first Tutorial, before its move: each side's General, who plays which side, how turns go, and where
 * the goal and the moves left are. A step with holes passes on a tap in one of them.
 */
export async function teachBasics(
	scene: Phaser.Scene,
	round: BoardRound,
	position: Position,
	top: number,
	info: readonly TutorialObject[],
): Promise<void> {
	const tutorial = round.tutorial(BASICS, { steps: 6 });
	if (!tutorial) return;
	const cells = (side: Side) => squaresOf(position, side).map((sq) => cellRect(sq, top));
	const red = cells('red');
	const black = cells('black');
	const generalOf = (side: Side) =>
		squaresOf(position, side).find((sq) => position.board[sq]?.kind === 'general');
	const [mine, theirs] = [generalOf('red'), generalOf('black')];
	const pointAt = (sq: Square | undefined): Step['hand'] =>
		sq === undefined ? undefined : centre(cellRect(sq, top));
	const only = (sq: Square | undefined) => (sq === undefined ? [] : [cellRect(sq, top)]);
	const infoRect = around(info);
	const steps: Step[] = [
		{ holes: only(mine), hand: pointAt(mine), tip: 'meet.general.red' },
		{ holes: only(theirs), hand: pointAt(theirs), tip: 'meet.general.black' },
		{ holes: red, hand: red[0] && centre(red[0]), tip: 'lesson.basics.red' },
		{ holes: black, hand: pointAt(theirs), tip: 'lesson.basics.black' },
		{ holes: [], tip: 'lesson.basics.turns' },
		{ holes: [infoRect], hand: centre(infoRect), tip: 'lesson.basics.goal' },
	];
	for (const step of steps) {
		if ((await show(scene, tutorial, step)) !== 'next') return;
	}
}

async function show(
	scene: Phaser.Scene,
	tutorial: Tutorial,
	{ holes, hand, tip }: Step,
): Promise<'next' | 'ended'> {
	const catches = holes.map((r) =>
		scene.add
			.zone(r.x, r.y, r.width, r.height)
			.setOrigin(0)
			.setDepth(CATCH_DEPTH)
			.setName('lesson.hole')
			.setInteractive()
			.on('pointerdown', () => tutorial.next()),
	);
	const end = await tutorial.step({ holes, tip, ...(hand && { hand: { tap: hand } }) });
	for (const zone of catches) zone.destroy();
	return end;
}
