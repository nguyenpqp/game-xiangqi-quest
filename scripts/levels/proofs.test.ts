import { describe, expect, it } from 'vitest';
import { rowOf, sagaLevels } from '../../src/game/config/index.ts';
import { PROOFS } from './proofs.ts';

const themeOf = (id: number): string | undefined => {
	const row = rowOf(id);
	return row && 'theme' in row ? row.theme : undefined;
};

describe('theme proofs', () => {
	it('holds on each stored level of its theme', () => {
		for (const [theme, proof] of Object.entries(PROOFS)) {
			for (const level of sagaLevels.filter((l) => themeOf(l.id) === theme))
				expect(proof(level), `level ${level.id} ${theme}`).toBe(true);
		}
	});
});
