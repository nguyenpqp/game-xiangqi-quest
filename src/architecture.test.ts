import { existsSync, readdirSync, readFileSync } from 'node:fs';
import { dirname, join, posix } from 'node:path';
import { fileURLToPath } from 'node:url';
import { describe, expect, it } from 'vitest';

/** Module folder (or single file) to layer, low to high. A file imports its own module or a lower layer. */
const LAYERS: Record<string, number> = {
	'src/game/logic/xiangqi': 0,
	'src/game/config': 1,
	'src/game/i18n': 1,
	'src/game/logic/goal': 2,
	'src/game/logic/bot': 2,
	'src/game/logic/round-state': 3,
	'src/game/logic/assist': 3,
	'src/game/logic/round.ts': 3, // template round logic; T04 replaces it with logic/round-state
	'src/game/persistence': 4,
	'src/game/view': 5,
	'src/game/scenes': 6,
	'src/game.ts': 7,
};

/** Same-layer imports the module table allows, as `from -> to` modules. */
const SAME_LAYER_ALLOWED = new Set(['src/game/logic/assist -> src/game/logic/round-state']);

/** Deep imports the template shipped with; T04 moves these callers onto each module's index.ts. */
const DEEP_ALLOWED = new Set([
	'src/game.ts -> src/game/config/game-config.ts',
	'src/game.ts -> src/game/persistence/profile.ts',
	'src/game.ts -> src/game/scenes/game-scene.ts',
	'src/game.ts -> src/game/view/art.ts',
	'src/game.ts -> src/game/view/audio.ts',
	'src/game/persistence/profile.test.ts -> src/game/config/game-config.ts',
	'src/game/scenes/game-scene.ts -> src/game/config/game-config.ts',
	'src/game/scenes/game-scene.ts -> src/game/persistence/profile.ts',
	'src/game/scenes/game-scene.ts -> src/game/view/art.ts',
	'src/game/scenes/game-scene.ts -> src/game/view/core.ts',
	'src/game/view/core.ts -> src/game/config/game-config.ts',
]);

interface Edge {
	from: string;
	to: string;
}

/** The module a file belongs to; a single-file module also owns its `.test.ts` twin. */
function moduleOf(file: string): string | null {
	const source = file.replace(/\.test\.ts$/, '.ts');
	let best: string | null = null;
	for (const mod of Object.keys(LAYERS)) {
		const inside = source === mod || source.startsWith(`${mod}/`);
		if (inside && (!best || mod.length > best.length)) best = mod;
	}
	return best;
}

function checkGraph(edges: Edge[]): string[] {
	const errors: string[] = [];
	for (const { from, to } of edges) {
		const a = moduleOf(from);
		const b = moduleOf(to);
		if (!a || !b) {
			errors.push(`${from} -> ${to}: file outside the layer table`);
			continue;
		}
		if (a === b) continue;
		const la = LAYERS[a] as number;
		const lb = LAYERS[b] as number;
		if (lb > la) errors.push(`${from} -> ${to}: imports a higher layer`);
		if (lb === la && !SAME_LAYER_ALLOWED.has(`${a} -> ${b}`)) {
			errors.push(`${from} -> ${to}: imports a module of the same layer`);
		}
		if (to !== b && to !== `${b}/index.ts` && !DEEP_ALLOWED.has(`${from} -> ${to}`)) {
			errors.push(`${from} -> ${to}: imports a deep file, not ${b}/index.ts`);
		}
	}
	return [...errors, ...findCycles(edges)];
}

function findCycles(edges: Edge[]): string[] {
	const next = new Map<string, string[]>();
	for (const { from, to } of edges) next.set(from, [...(next.get(from) ?? []), to]);
	const state = new Map<string, 'open' | 'done'>();
	const cycles: string[] = [];
	const visit = (file: string, path: string[]): void => {
		if (state.get(file) === 'done') return;
		if (state.get(file) === 'open') {
			cycles.push(`cycle: ${[...path.slice(path.indexOf(file)), file].join(' -> ')}`);
			return;
		}
		state.set(file, 'open');
		for (const to of next.get(file) ?? []) visit(to, [...path, file]);
		state.set(file, 'done');
	};
	for (const file of next.keys()) visit(file, []);
	return cycles;
}

const IMPORT =
	/(?:^|[\s;])(?:import|export)\s[^'";]*?from\s*['"]([^'"]+)['"]|^\s*import\s*['"]([^'"]+)['"]/gm;

/** Relative imports of TypeScript files under `src/`; asset imports (json, png) are skipped. */
function readGraph(root: string): Edge[] {
	const edges: Edge[] = [];
	const files = readdirSync(join(root, 'src'), { recursive: true, encoding: 'utf8' });
	for (const rel of files) {
		if (!rel.endsWith('.ts')) continue;
		const from = posix.join('src', rel.replaceAll('\\', '/'));
		const text = readFileSync(join(root, from), 'utf8');
		for (const m of text.matchAll(IMPORT)) {
			const spec = (m[1] ?? m[2] ?? '').split('?')[0] as string;
			if (!spec.startsWith('.')) continue;
			const base = posix.join(posix.dirname(from), spec);
			const to = [base, `${base}.ts`, `${base}/index.ts`].find(
				(p) => p.endsWith('.ts') && existsSync(join(root, p)),
			);
			if (to) edges.push({ from, to });
			else if (!/\.\w+$/.test(base)) edges.push({ from, to: `${base} (unresolved)` });
		}
	}
	return edges;
}

describe('module layers', () => {
	it('holds for every import under src/', () => {
		const edges = readGraph(join(dirname(fileURLToPath(import.meta.url)), '..'));
		expect(edges.length).toBeGreaterThan(0);
		expect(checkGraph(edges)).toEqual([]);
	});

	it('catches a higher layer, a sibling, a deep file, an unknown file and a cycle', () => {
		const errors = checkGraph([
			{ from: 'src/game/logic/xiangqi/rules.ts', to: 'src/game/logic/goal/index.ts' },
			{ from: 'src/game/logic/goal/index.ts', to: 'src/game/logic/bot/index.ts' },
			{ from: 'src/game/scenes/board.ts', to: 'src/game/logic/xiangqi/rules.ts' },
			{ from: 'src/game/logic/stray.ts', to: 'src/game/logic/xiangqi/index.ts' },
			{ from: 'src/game/view/a.ts', to: 'src/game/view/b.ts' },
			{ from: 'src/game/view/b.ts', to: 'src/game/view/a.ts' },
		]);
		expect(errors).toEqual([
			expect.stringMatching(/rules\.ts -> .*goal\/index\.ts: imports a higher layer/),
			expect.stringMatching(
				/goal\/index\.ts -> .*bot\/index\.ts: imports a module of the same layer/,
			),
			expect.stringMatching(/board\.ts -> .*rules\.ts: imports a deep file/),
			expect.stringMatching(/stray\.ts -> .*: file outside the layer table/),
			'cycle: src/game/view/a.ts -> src/game/view/b.ts -> src/game/view/a.ts',
		]);
	});

	it('allows the listed same-layer import and imports of a lower index.ts', () => {
		expect(
			checkGraph([
				{ from: 'src/game/logic/assist/index.ts', to: 'src/game/logic/round-state/index.ts' },
				{ from: 'src/game/scenes/board.ts', to: 'src/game/logic/xiangqi/index.ts' },
				{ from: 'src/game/logic/goal/index.ts', to: 'src/game/config/index.ts' },
			]),
		).toEqual([]);
	});
});
