import { playableLevel } from './level-route';

/** `?level=<n>` on a dev build opens that level once; no param, an unknown id or a live build gives undefined. */
export function devLevel(): number | undefined {
	if (!import.meta.env.DEV || typeof location === 'undefined') return undefined;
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
