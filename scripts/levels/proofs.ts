import { LESSONS, type Lesson } from '../../src/game/config/index.ts';
import type { Proof } from './proof-kit.ts';
import { EARLY_PROOFS } from './proofs-early.ts';
import { HOME_PROOFS } from './proofs-home.ts';
import { CHECK_PROOFS, MATE_PROOFS } from './proofs-mate.ts';

export type { Proof } from './proof-kit.ts';

const found: Partial<Record<Lesson, Proof>> = {
	...EARLY_PROOFS,
	...HOME_PROOFS,
	...CHECK_PROOFS,
	...MATE_PROOFS,
};
const missing = LESSONS.filter((l) => !found[l]);
if (missing.length) throw new Error(`no proof for ${missing.join(', ')}`);

/** Each lesson's proof: true when a stored level shows it. */
export const PROOFS = found as Record<Lesson, Proof>;
