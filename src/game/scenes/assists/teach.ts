import type { LevelRound, Tutorial } from '@zp/nibble';
import type { Level } from '../../config';
import { parseMoveKey, type Square } from '../../logic/xiangqi';
import { pieceFrame, pointOf } from '../../view';
import { cellRect } from './assist-draw';
import type { AssistContext } from './round-assists';

/**
 * The first level of a piece kind: an Intro card that names both characters and the kind, then a Tutorial whose hand
 * taps the piece and then its target (the solution's first move). Both show once per player.
 */
export class Teach {
	private tutorial: Tutorial | null = null;
	/** The square whose tap passes the open step. */
	private waitFor: Square | null = null;

	constructor(ctx: AssistContext, round: LevelRound, level: Level, top: number) {
		void this.run(ctx, round, level, top);
	}

	/** The player selected a piece on `sq`, or moved one there. */
	tapped(sq: Square): void {
		if (sq !== this.waitFor) return;
		this.waitFor = null;
		this.tutorial?.next();
	}

	private async run(
		ctx: AssistContext,
		round: LevelRound,
		level: Level,
		top: number,
	): Promise<void> {
		const kind = level.teach;
		const first = level.solution[0];
		if (!kind || !first) return;
		await ctx.introduce({
			id: `intro.${kind}`,
			title: `intro.${kind}.title`,
			text: `intro.${kind}.text`,
			art: pieceFrame({ side: 'red', kind }),
		});
		this.tutorial = round.tutorial(`tutorial.${kind}`, { steps: 2 });
		const { from, to } = parseMoveKey(first);
		const step = (sq: Square, tip: string) => {
			this.waitFor = sq;
			return this.tutorial?.step({
				holes: [cellRect(sq, top)],
				hand: { tap: pointOf(sq, top) },
				tip,
			});
		};
		if ((await step(from, 'assist.tapPiece')) === 'next') await step(to, 'assist.tapTarget');
	}
}
