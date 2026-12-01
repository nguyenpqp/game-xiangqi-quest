import {
	consoleDefine,
	listingSnapshot,
	nibbleEntry,
	nibbleLibraries,
} from '@zp/nibble-build/vite';
import { defineNibiConfig } from 'nibi/vite';
import type { ConfigEnv } from 'vite';

// `nibbleEntry` boots src/game.ts; shared libraries, the Console define and the listing snapshot: "Vite" in node_modules/@zp/nibble-build/docs/project.md.
export default ({ mode }: ConfigEnv) =>
	defineNibiConfig({
		libraries: nibbleLibraries,
		publicDir: 'res',
		plugins: [nibbleEntry(import.meta.dirname), listingSnapshot(mode, import.meta.dirname)],
		define: consoleDefine(mode, import.meta.dirname),
		server: {
			host: '127.0.0.1',
		},
	});
