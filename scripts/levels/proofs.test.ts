import { describe, expect, it } from 'vitest';
import { type LevelRow, rowOf, sagaLevels } from '../../src/game/config/index.ts';
import { proofOf } from './proofs.ts';

describe('theme proofs', () => {
	it('holds on each stored level of its theme', () => {
		const proved = sagaLevels.filter((l) => proofOf(rowOf(l.id) as LevelRow));
		expect(proved.length).toBeGreaterThan(0);
		for (const level of proved)
			expect(proofOf(rowOf(level.id) as LevelRow)?.(level), `level ${level.id}`).toBe(true);
	});
});
