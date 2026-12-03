import type { LevelRow } from '../../src/game/config/index.ts';
import type { Proof } from './proof-kit.ts';
import { CANNON_PROOFS } from './proofs-cannon.ts';
import { EARLY_PROOFS } from './proofs-early.ts';
import { HOME_PROOFS } from './proofs-home.ts';
import { CHECK_PROOFS, MATE_PROOFS } from './proofs-mate.ts';
import { type RecipeKey, recipeKeyOf } from './recipe.ts';

export type { Proof } from './proof-kit.ts';

/** The rows that have a proof of their own, by recipe key: true when a stored level shows what the row teaches. */
export const PROOFS: Partial<Record<RecipeKey, Proof>> = {
	...EARLY_PROOFS,
	...CANNON_PROOFS,
	...HOME_PROOFS,
	...CHECK_PROOFS,
	...MATE_PROOFS,
};

/** The proof of a row, when it has one. */
export const proofOf = (row: LevelRow): Proof | undefined => PROOFS[recipeKeyOf(row)];
