import { drill } from '../beginner.ts';
import { homeGuards } from '../motifs-elephant.ts';
import { advisorDoor, advisorPrey, advisorStar } from '../motifs-home.ts';
import { advisorScreen } from '../motifs-palace.ts';
import type { Course } from '../recipe.ts';
import { team } from './home.ts';

const star = (n: number) =>
	drill({ goal: 'reach', mover: 'advisor', motif: (r) => advisorStar(r, n) });
const prey = (n: number) =>
	drill({ goal: 'capture', mover: 'advisor', motif: (r, c) => advisorPrey(r, c, n) });

export const ADVISOR: Course = {
	'learn:advisor.move': star(1),
	'familiar:advisor.move': star(2),
	'learn:advisor.move:capture': prey(1),
	'familiar:advisor.move:capture': prey(2),
	'advisor.combine': drill(team('advisor')),
	'advisor.withHorse': drill({ ...team('advisor', 'horse'), walls: [0, 2] }),
	'advisor.withCannon': drill({
		goal: 'capture',
		uses: ['advisor', 'cannon'],
		walls: [0, 2],
		motif: advisorScreen,
	}),
	'advisor.guards': drill({
		goal: 'captureAll',
		uses: ['advisor', 'elephant'],
		motif: homeGuards,
	}),
	'advisor.hard': drill({ goal: 'capture', uses: ['advisor', 'chariot'], motif: advisorDoor }),
};
