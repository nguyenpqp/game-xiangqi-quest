import { type Chapter, chapterOn } from './chapters';
import { learnLevelOf, type Rule, type RuleId } from './curriculum';

export { learnLevelOf, RULES, type Rule, type RuleId } from './curriculum';

/** The chapter where the player learns the rule. */
export const learnChapterOf = (rule: Rule): Chapter => chapterOn(rule.topic);

/** A rule is learned once the player has cleared the level that teaches it. */
export const isLearned = (id: RuleId, cleared: (level: number) => boolean): boolean =>
	cleared(learnLevelOf(id));
