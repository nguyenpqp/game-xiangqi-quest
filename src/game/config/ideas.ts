import { RULES, type RuleId, rowOf } from './curriculum';

const IDEAS: ReadonlySet<RuleId> = new Set(RULES.filter((r) => 'idea' in r).map((r) => r.id));

/** An idea is a good way to play, not a rule of the game: no move is refused by it, so no level shows it too early. */
export const isIdea = (id: RuleId): boolean => IDEAS.has(id);

/** The idea a learn row teaches; undefined on every other level. */
export const ideaAt = (id: number): RuleId | undefined => {
	const row = rowOf(id);
	const rule = row?.role === 'learn' ? row.rules[0] : undefined;
	return rule && isIdea(rule) ? rule : undefined;
};

/** A Show row: the game guides each move of its stored line from the first try. */
export const isShowRow = (id: number): boolean => {
	const row = rowOf(id);
	return row?.role === 'learn' && row.show === true;
};
