/** How a piece face is composed from its layers: the illustration shrinks and fades while the character grows. */
export interface PieceStage {
	/** The first level of the stage. */
	readonly fromLevel: number;
	readonly iconScale: number;
	readonly iconAlpha: number;
	readonly charScale: number;
	/** `bottom`: the character under a lifted icon; `centre`: the character over the icon. */
	readonly charAt: 'bottom' | 'centre';
}

/** One step after each boss milestone, so the player ends the saga on traditional pieces. */
export const PIECE_STAGES: readonly PieceStage[] = [
	{ fromLevel: 1, iconScale: 0.8, iconAlpha: 1, charScale: 0.24, charAt: 'bottom' },
	{ fromLevel: 11, iconScale: 0.68, iconAlpha: 1, charScale: 0.36, charAt: 'bottom' },
	{ fromLevel: 21, iconScale: 0.56, iconAlpha: 0.85, charScale: 0.5, charAt: 'bottom' },
	{ fromLevel: 31, iconScale: 0.45, iconAlpha: 0.55, charScale: 0.68, charAt: 'centre' },
	{ fromLevel: 41, iconScale: 0.4, iconAlpha: 0.25, charScale: 0.86, charAt: 'centre' },
];

/** The stage of a level id; the endless tail (61 and up) keeps the last one. */
export function pieceStage(levelId: number): PieceStage {
	let stage = PIECE_STAGES[0] as PieceStage;
	for (const s of PIECE_STAGES) if (s.fromLevel <= levelId) stage = s;
	return stage;
}
