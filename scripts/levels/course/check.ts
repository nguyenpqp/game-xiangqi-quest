import { drill } from '../beginner.ts';
import type { Course } from '../recipe.ts';

export const CHECK: Course = {
	'learn:check.give': drill({ goal: 'check', mover: 'chariot', walls: [1, 2], guards: 1 }),
	'familiar:check.give': drill({ goal: 'check', mover: 'horse', walls: [1, 2], guards: 1 }),
	'check.safe': drill({ goal: 'check', extra: ['chariot', 'horse'], walls: [1, 2], guards: 2 }),
};
