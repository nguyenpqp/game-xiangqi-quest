import { type Chapter, chapterOf, chapterOn, type Topic } from './chapters';
import type { Lesson } from './lessons';
import { sagaLevels } from './levels';

/** Every rule the saga teaches, in teaching order; the Rulebook lists them by chapter. */
export const RULES = [
	{ id: 'chariot.move', topic: 'chariot' },
	{ id: 'chariot.capture', topic: 'chariot' },
	{ id: 'chariot.block', topic: 'chariot' },
	{ id: 'cannon.move', topic: 'cannon' },
	{ id: 'cannon.screen', topic: 'cannon' },
	{ id: 'horse.move', topic: 'horse' },
	{ id: 'horse.leg', topic: 'horse' },
	{ id: 'soldier.forward', topic: 'soldier' },
	{ id: 'soldier.sideways', topic: 'soldier' },
	{ id: 'soldier.noBack', topic: 'soldier' },
	{ id: 'elephant.move', topic: 'elephant' },
	{ id: 'elephant.eye', topic: 'elephant' },
	{ id: 'elephant.river', topic: 'elephant' },
	{ id: 'advisor.move', topic: 'advisor' },
	{ id: 'general.move', topic: 'general' },
	{ id: 'general.face', topic: 'general' },
	{ id: 'check.give', topic: 'check' },
	{ id: 'check.pin', topic: 'check' },
	{ id: 'check.escape', topic: 'check' },
	{ id: 'mate.one', topic: 'mate1' },
	{ id: 'mate.noMoves', topic: 'mate1' },
	{ id: 'mate.horseCannon', topic: 'mate23' },
	{ id: 'mate.doubleChariot', topic: 'mate23' },
	{ id: 'mate.doubleCannon', topic: 'mate23' },
] as const satisfies readonly { id: string; topic: Topic }[];

export type Rule = (typeof RULES)[number];
export type RuleId = Rule['id'];

/**
 * The lesson of the level that teaches each rule, until curriculum v3 gives every rule a learn level of its own.
 * `null`: no level teaches it yet.
 */
const LEARN_LESSON: Readonly<Record<RuleId, Lesson | null>> = {
	'chariot.move': 'chariot.rank',
	'chariot.capture': 'chariot.file',
	'chariot.block': 'chariot.ownBlock',
	'cannon.move': 'cannon.slide',
	'cannon.screen': 'cannon.screen',
	'horse.move': 'horse.jump',
	'horse.leg': 'horse.hobbled',
	'soldier.forward': 'soldier.forward',
	'soldier.sideways': 'soldier.sideways',
	'soldier.noBack': 'soldier.noBack',
	'elephant.move': 'elephant.move',
	'elephant.eye': 'elephant.eye',
	'elephant.river': 'elephant.river',
	'advisor.move': 'advisor.move',
	'general.move': 'general.step',
	'general.face': 'general.face',
	'check.give': 'check.chariot',
	'check.pin': 'general.pin',
	'check.escape': null,
	'mate.one': 'mate.ironBolt',
	'mate.noMoves': null,
	'mate.horseCannon': 'mate.horseCannon',
	'mate.doubleChariot': 'mate.doubleChariot',
	'mate.doubleCannon': 'mate.doubleCannon',
};

/** The saga level a tap on the rule replays: the first that teaches it. */
export function learnLevelOf(id: RuleId): number | null {
	const lesson = LEARN_LESSON[id];
	if (lesson === null) return null;
	return sagaLevels.find((level) => level.lesson === lesson)?.id ?? null;
}

/** The chapter where the player learns the rule: its learn level's, else the chapter of its topic. */
export function learnChapterOf(rule: Rule): Chapter {
	const level = learnLevelOf(rule.id);
	return (level === null ? undefined : chapterOf(level)) ?? chapterOn(rule.topic);
}

/** A rule is learned once the player has cleared the level that teaches it. */
export function isLearned(id: RuleId, cleared: (level: number) => boolean): boolean {
	const level = learnLevelOf(id);
	return level !== null && cleared(level);
}
