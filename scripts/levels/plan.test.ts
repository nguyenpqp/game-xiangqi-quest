import { describe, expect, it } from 'vitest';
import {
	CHAPTERS,
	CURRICULUM,
	chapterOn,
	type LevelRow,
	movesRange,
	rowOf,
} from '../../src/game/config/index.ts';
import { sagaRecipe, unplanned } from './plan.ts';
import { recipeKeyOf } from './recipe.ts';

describe('the generator reads the curriculum', () => {
	it('names every recipe from some row, so no recipe is left behind by a table change', () => {
		expect(unplanned.recipes).toEqual([]);
	});

	it('gives each planned level the move range of its row', () => {
		const planned = CURRICULUM.filter((r) => sagaRecipe(r.id));
		expect(planned.map((r) => sagaRecipe(r.id)?.moves)).toEqual(planned.map(movesRange));
	});

	it('shows the piece card on the first level of each piece chapter and nowhere else', () => {
		const pieces = CHAPTERS.filter(
			(c) => !['check', 'mate1', 'mate23', 'opening', 'middle'].includes(c.topic),
		);
		const taught = CURRICULUM.filter((r) => sagaRecipe(r.id)?.teach).map((r) => r.id);
		const firsts = pieces.map((c) => chapterOn(c.topic).first).filter((id) => sagaRecipe(id));
		expect(taught).toEqual(firsts);
	});

	it('names the capture recipe of a row that shows a capture, apart from the move recipe', () => {
		const row = rowOf(1) as LevelRow;
		expect(recipeKeyOf(row)).toBe('learn:chariot.move');
		expect(recipeKeyOf({ ...row, shows: 'capture' } as LevelRow)).toBe(
			'learn:chariot.move:capture',
		);
	});

	it('takes the bot from the row, so a row that names none plays the stored line', () => {
		const planned = CURRICULUM.filter((r) => sagaRecipe(r.id));
		expect(planned.map((r) => sagaRecipe(r.id)?.bot)).toEqual(planned.map((r) => r.bot));
	});
});
