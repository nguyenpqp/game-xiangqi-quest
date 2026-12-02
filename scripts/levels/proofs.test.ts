import { describe, expect, it } from 'vitest';
import { sagaLevels, type Theme } from '../../src/game/config/index.ts';
import { PROOFS } from './proofs.ts';

describe('theme proofs', () => {
	// The v2 bank names each level's theme in its legacy `lesson` field; the v3 bank finds it by the level's row.
	it('holds on each stored level of its theme', () => {
		for (const [theme, proof] of Object.entries(PROOFS)) {
			for (const level of sagaLevels.filter((l) => l.lesson === (theme as Theme)))
				expect(proof(level), `level ${level.id} ${theme}`).toBe(true);
		}
	});
});
