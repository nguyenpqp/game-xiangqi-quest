import { RULES, type RuleId, rowOf, type Topic } from './curriculum';

const IDEA_RULES = RULES.filter((r) => 'idea' in r);
const IDEAS: ReadonlySet<RuleId> = new Set(IDEA_RULES.map((r) => r.id));

/** An idea is a good way to play, not a rule of the game: no move is refused by it, so no level shows it too early. */
export const isIdea = (id: RuleId): boolean => IDEAS.has(id);

const IDEA_TOPICS: ReadonlySet<Topic> = new Set(IDEA_RULES.map((r) => r.topic));

/** A chapter that teaches ideas on a full board: it brings no new piece and no new rule. */
export const isIdeaChapter = (topic: Topic): boolean => IDEA_TOPICS.has(topic);

/** A chapter on a real game's board: the chapters of ideas, then a whole game. It brings no new piece. */
export const isFullBoardChapter = (topic: Topic): boolean =>
	isIdeaChapter(topic) || topic === 'game';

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
