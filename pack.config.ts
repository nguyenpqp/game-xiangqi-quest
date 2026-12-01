import type { PackConfig } from '@zp/nibble-build';

// Source art in `art/<group>/` packs into atlases with `pnpm pack-assets`: node_modules/@zp/nibble-build/docs/assets.md.
const config: PackConfig = {
	groups: [
		{ out: 'src/game/atlas/ui', sources: [{ dir: 'art/ui', prefix: 'ui/' }] },
		{ out: 'src/game/atlas/pieces', sources: [{ dir: 'art/pieces', prefix: 'pieces/' }] },
	],
};

export default config;
