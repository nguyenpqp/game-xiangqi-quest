import type { LevelRow, Theme } from '../../src/game/config/index.ts';
import type { Proof } from './proof-kit.ts';
import { EARLY_PROOFS } from './proofs-early.ts';
import { HOME_PROOFS } from './proofs-home.ts';
import { CHECK_PROOFS, MATE_PROOFS } from './proofs-mate.ts';

export type { Proof } from './proof-kit.ts';

/** The themes that have a proof of their own: true when a stored level shows the theme. */
export const PROOFS: Partial<Record<Theme, Proof>> = {
	...EARLY_PROOFS,
	...HOME_PROOFS,
	...CHECK_PROOFS,
	...MATE_PROOFS,
};

/** The proof of a combine or review row's theme, when it has one. */
export const proofOf = (row: LevelRow): Proof | undefined =>
	'theme' in row ? PROOFS[row.theme] : undefined;
