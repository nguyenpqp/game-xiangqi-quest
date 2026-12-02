import { describe, expect, it } from 'vitest';
import { CHAPTERS, CURRICULUM, chapterOn, movesRange } from '../../src/game/config/index.ts';
import { sagaRecipe, unplanned } from './plan.ts';

describe('the generator reads the curriculum', () => {
	it('names every recipe from some row, so no recipe is left behind by a table change', () => {
		expect(unplanned.recipes).toEqual([]);
	});

	it('gives each planned level the move range of its row', () => {
		const planned = CURRICULUM.filter((r) => sagaRecipe(r.id));
		expect(planned.map((r) => sagaRecipe(r.id)?.moves)).toEqual(planned.map(movesRange));
	});

	it('shows the piece card on the first level of each piece chapter and nowhere else', () => {
		const pieces = CHAPTERS.filter((c) => !['check', 'mate1', 'mate23'].includes(c.topic));
		const taught = CURRICULUM.filter((r) => sagaRecipe(r.id)?.teach).map((r) => r.id);
		const firsts = pieces.map((c) => chapterOn(c.topic).first).filter((id) => sagaRecipe(id));
		expect(taught).toEqual(firsts);
	});
});
