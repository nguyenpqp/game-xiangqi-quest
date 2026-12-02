import type { LevelRound, Tutorial } from '@zp/nibble';
import { type Level, PICTURE_STAGE, pieceStage } from '../../config';
import { parseMoveKey, type Square } from '../../logic/xiangqi';
import { pieceFrame, pointOf } from '../../view';
import { cellRect } from './assist-draw';
import type { AssistContext } from './round-assists';

/**
 * The first level whose pieces show a smaller picture shows an Intro card that points to Show icons.
 * The first level of a piece kind shows an Intro card that names both characters and the kind, then a Tutorial whose
 * hand taps the piece and then its target (the solution's first move). Each shows once per player.
 */
export class Teach {
	private tutorial: Tutorial | null = null;
	/** The square whose tap passes the open step. */
	private waitFor: Square | null = null;

	tapped(sq: Square): void {
		if (sq !== this.waitFor) return;
		this.waitFor = null;
		this.tutorial?.next();
	}

	async run(ctx: AssistContext, round: LevelRound, level: Level, top: number): Promise<void> {
		const stage = pieceStage(level.id);
		if (stage !== PICTURE_STAGE) {
			await ctx.introduce({
				id: 'intro.pictures',
				title: 'intro.pictures.title',
				text: 'intro.pictures.text',
				art: pieceFrame({ side: 'red', kind: 'general' }, stage),
			});
		}
		const kind = level.teach;
		const first = level.solution[0];
		if (!kind || !first) return;
		await ctx.introduce({
			id: `intro.${kind}`,
			title: `intro.${kind}.title`,
			text: `intro.${kind}.text`,
			art: pieceFrame({ side: 'red', kind }, stage),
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
