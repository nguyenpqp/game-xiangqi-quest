import { writeFileSync } from 'node:fs';
import type { Level } from '../../src/game/config/index.ts';

const OUT = new URL('../../src/game/config/levels/', import.meta.url);

/** Writes `levels` as the generated bank `file` that exports `name`, under `header`; gives its size as JSON. */
export function writeBank(
	file: string,
	name: string,
	header: string,
	levels: readonly Level[],
): number {
	const text = `// ${header}
import type { Level } from '../level-types';

export const ${name}: Level[] = [
${levels.map((l) => `\t${JSON.stringify(l)},`).join('\n')}
];
`;
	writeFileSync(new URL(file, OUT), text);
	return JSON.stringify(levels).length;
}
