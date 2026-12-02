import { readFileSync } from 'node:fs';
import { registerHooks, stripTypeScriptTypes } from 'node:module';
import { fileURLToPath } from 'node:url';

// The game's sources import './fen' without an extension, as Vite resolves it; Node needs the file.
// The kit ships TypeScript sources, which Node will not strip under node_modules by itself.
registerHooks({
	resolve(specifier, context, next) {
		try {
			return next(specifier, context);
		} catch (err) {
			if (!specifier.startsWith('.')) throw err;
			for (const suffix of ['.ts', '/index.ts']) {
				try {
					return next(specifier + suffix, context);
				} catch {}
			}
			throw err;
		}
	},
	load(url, context, next) {
		if (!url.includes('/node_modules/') || !url.endsWith('.ts')) return next(url, context);
		const source = stripTypeScriptTypes(readFileSync(fileURLToPath(url), 'utf8'));
		return { format: 'module', source, shortCircuit: true };
	},
});
