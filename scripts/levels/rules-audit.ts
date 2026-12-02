import { levelById, sagaLevels } from '../../src/game/config/index.ts';
import { metRules, RULE_LESSONS, type Rule } from './hidden-rules.ts';
import { introOf } from './plan.ts';

/**
 * For each rule the board does not show, the saga level that teaches it, its stored minMoves, and
 * the earlier levels whose fastest play meets it (`*`: the refused move captures or reaches the goal).
 * Run: node --import ./scripts/levels/hooks.ts scripts/levels/rules-audit.ts
 */
const last = Math.max(...Object.values(RULE_LESSONS).map(introOf));
const met = new Map<Rule, Map<number, boolean>>();
for (const level of sagaLevels.filter((l) => l.id < last)) {
	for (const [rule, tempting] of metRules(level)) {
		const byLevel = met.get(rule) ?? new Map<number, boolean>();
		byLevel.set(level.id, tempting);
		met.set(rule, byLevel);
	}
}

const breaking = new Set<number>();
for (const [rule, lesson] of Object.entries(RULE_LESSONS) as [Rule, string][]) {
	const at = introOf(RULE_LESSONS[rule]);
	const before = [...(met.get(rule) ?? [])].filter(([id]) => id < at);
	for (const [id] of before) breaking.add(id);
	const ids = before.map(([id, tempting]) => `${id}${tempting ? '*' : ''}`).join(' ');
	const stored = levelById(at);
	console.log(
		`${rule}: ${lesson} at L${at} (stored lesson ${stored?.lesson}, minMoves ${stored?.minMoves}); met before by ${before.length}: ${ids}`,
	);
}
console.log(
	`levels that meet a rule before it is taught: ${[...breaking].sort((a, b) => a - b).join(' ')}`,
);
