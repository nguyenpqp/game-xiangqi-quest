import { drill } from '../beginner.ts';
import { advisorEdge } from '../motifs-palace.ts';
import type { Course } from '../recipe.ts';
import { home, team } from './home.ts';

export const ADVISOR: Course = {
	'learn:advisor.move': drill({ ...home('advisor', 1), walls: [1, 0] }),
	'familiar:advisor.move': drill({ ...home('advisor', 2), walls: [1, 0], motif: advisorEdge }),
	'advisor.combine': drill(team('advisor')),
	'advisor.hard': drill({ ...home('advisor', 2), walls: [1, 2], guards: 1 }),
};
