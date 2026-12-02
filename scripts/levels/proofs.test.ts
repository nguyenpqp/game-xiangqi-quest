import { describe, expect, it } from 'vitest';
import { rowOf, sagaLevels } from '../../src/game/config/index.ts';
import { PROOFS } from './proofs.ts';

describe('theme proofs', () => {
	it('holds on each stored level of its theme', () => {
		for (const [theme, proof] of Object.entries(PROOFS)) {
			for (const level of sagaLevels) {
				const row = rowOf(level.id);
				if (row && 'theme' in row && row.theme === theme)
					expect(proof(level), `level ${level.id} ${theme}`).toBe(true);
			}
		}
	});
});
