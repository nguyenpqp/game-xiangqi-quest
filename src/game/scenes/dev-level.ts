import { levelById } from '../config';

/** `?level=<n>` on a dev build opens that level; no param, an unknown id or a live build gives undefined. */
export function devLevel(): number | undefined {
	if (!import.meta.env.DEV || typeof location === 'undefined') return undefined;
	const id = Number(new URLSearchParams(location.search).get('level'));
	return levelById(id) ? id : undefined;
}
