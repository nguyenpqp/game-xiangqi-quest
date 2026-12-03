import { drill } from '../beginner.ts';
import {
	acrossRiver,
	blockedPrey,
	elephantGuard,
	elephantPrey,
	elephantStar,
} from '../motifs-elephant.ts';
import { twinMovers } from '../motifs-shots.ts';
import type { Course } from '../recipe.ts';
import { team } from './home.ts';

const star = (n: number) =>
	drill({ goal: 'reach', mover: 'elephant', motif: (r) => elephantStar(r, n) });
const prey = (n: number, blocked = false) =>
	drill({ goal: 'capture', mover: 'elephant', motif: (r, c) => elephantPrey(r, c, n, blocked) });
const river = (n: number) =>
	drill({ goal: 'capture', mover: 'chariot', motif: (r, c) => acrossRiver(r, c, n) });

export const ELEPHANT: Course = {
	'learn:elephant.move': star(1),
	'familiar:elephant.move': star(2),
	'learn:elephant.move:capture': prey(1),
	'familiar:elephant.move:capture': prey(2),
	'learn:elephant.eye': drill({
		goal: 'capture',
		mover: 'elephant',
		motif: (r, c) => twinMovers(r, c, 'elephant'),
	}),
	'familiar:elephant.eye': prey(2, true),
	'learn:elephant.river': river(1),
	'familiar:elephant.river': river(2),
	'elephant.guard': drill({ goal: 'capture', mover: 'elephant', motif: elephantGuard }),
	'elephant.combine': drill({ ...team('elephant'), extraNear: 6, walls: [1, 2], guards: 1 }),
	'elephant.review': drill({
		goal: 'capture',
		mover: 'elephant',
		walls: [1, 1],
		motif: blockedPrey,
	}),
};
