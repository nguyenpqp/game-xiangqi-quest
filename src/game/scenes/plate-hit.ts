/**
 * The hit square of a plate button in its texture's own px: centred on the art and at least the drawn plate,
 * `radius` design px, across, so a tap anywhere on the plate counts and not only one on the smaller icon.
 */
export function plateHitArea(
	frame: { readonly width: number; readonly height: number },
	scale: number,
	radius: number,
): { x: number; y: number; width: number; height: number } {
	const side = Math.max((2 * radius) / scale, frame.width, frame.height);
	return { x: (frame.width - side) / 2, y: (frame.height - side) / 2, width: side, height: side };
}
