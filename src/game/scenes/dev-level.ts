import { playableLevel } from './level-route';

/**
 * `?level=<n>` opens that level once, on a dev build or a build made with `VITE_LEVEL_LINK=1` (the public
 * Pages build); no param, an unknown id or any other build gives undefined.
 */
export function devLevel(): number | undefined {
	const enabled = import.meta.env.DEV || import.meta.env.VITE_LEVEL_LINK === '1';
	if (!enabled || typeof location === 'undefined') return undefined;
	const params = new URLSearchParams(location.search);
	const id = Number(params.get('level'));
	// One use only: a reload opens the saga map, as it does for a player.
	params.delete('level');
	const query = params.toString();
	if (typeof history !== 'undefined')
		history.replaceState(
			history.state,
			'',
			`${location.pathname}${query ? `?${query}` : ''}${location.hash}`,
		);
	return id > 0 && playableLevel(id) ? id : undefined;
}
