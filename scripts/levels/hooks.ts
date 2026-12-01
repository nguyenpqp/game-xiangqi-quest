import { registerHooks } from 'node:module';

// The game's sources import './fen' without an extension, as Vite resolves it; Node needs the file.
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
});
