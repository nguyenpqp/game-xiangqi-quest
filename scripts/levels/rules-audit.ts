import { learnLevelOf, levelById, sagaLevels } from '../../src/game/config/index.ts';
import { LAST_GATE, metRules, REFUSAL_RULE, type Rule } from './hidden-rules.ts';

/**
 * For each Rulebook rule that gates a refusal the board does not show: its learn level, that level's stored
 * minMoves, and the earlier levels whose fastest play meets one of its refusals (`*`: the refused move captures or
 * reaches the goal).
 * Run: node --import ./scripts/levels/hooks.ts scripts/levels/rules-audit.ts
 */
const met = new Map<Rule, Map<number, boolean>>();
for (const level of sagaLevels.filter((l) => l.id < LAST_GATE)) {
	for (const [refusal, tempting] of metRules(level)) {
		const byLevel = met.get(refusal) ?? new Map<number, boolean>();
		byLevel.set(level.id, tempting);
		met.set(refusal, byLevel);
	}
}

const refusals = Object.keys(REFUSAL_RULE) as Rule[];
const breaking = new Set<number>();
for (const rule of new Set(refusals.map((r) => REFUSAL_RULE[r]))) {
	if (!rule) continue;
	const at = learnLevelOf(rule);
	const before = refusals
		.filter((r) => REFUSAL_RULE[r] === rule)
		.flatMap((refusal) =>
			[...(met.get(refusal) ?? [])]
				.filter(([id]) => id < at)
				.map(([id, tempting]) => ({ id, tempting, refusal })),
		);
	for (const { id } of before) breaking.add(id);
	const ids = before.map((b) => `${b.id}${b.tempting ? '*' : ''} (${b.refusal})`).join(' ');
	console.log(
		`${rule} at L${at} (stored minMoves ${levelById(at)?.minMoves}); met before by ${before.length}: ${ids}`,
	);
}
console.log(
	`levels that meet a rule before it is taught: ${[...breaking].sort((a, b) => a - b).join(' ')}`,
);
