import { between, redPlies } from './geometry.ts';
import type { Proof } from './proof-kit.ts';
import type { RecipeKey } from './recipe.ts';

/** The Cannon chapter's boss: it ends on a Cannon shot over a red piece the player moved there, not the General. */
export const CANNON_PROOFS: Partial<Record<RecipeKey, Proof>> = {
	'boss:cannon': (l) => {
		const plies = redPlies(l);
		const last = plies.at(-1);
		if (last?.piece.kind !== 'cannon' || !last.captured) return false;
		const screen = between(last.move.from, last.move.to)?.find((sq) => last.before.board[sq]);
		const p = screen === undefined ? undefined : last.before.board[screen];
		return (
			p?.side === 'red' &&
			p.kind !== 'general' &&
			plies.slice(0, -1).some((ply) => ply.move.to === screen)
		);
	},
};
