import { expect, it } from 'vitest';
import { plateHitArea } from './plate-hit';

// Nibble criterion 14: a tap target is at least 32 px on a 390-px phone, about 60 design px. The plate is
// 88 design px across, so a hit that covers the plate passes; one sized to the icon alone did not.
it('covers the whole drawn plate, whatever the icon size', () => {
	for (const [frame, size] of [
		[{ width: 128, height: 128 }, 44],
		[{ width: 96, height: 64 }, 57.6],
		[{ width: 200, height: 200 }, 72],
	] as const) {
		const scale = size / Math.max(frame.width, frame.height);
		const hit = plateHitArea(frame, scale, 44);
		expect(hit.width * scale).toBeGreaterThanOrEqual(88);
		expect(hit.height * scale).toBeGreaterThanOrEqual(88);
		expect(hit.x + hit.width / 2).toBe(frame.width / 2);
		expect(hit.y + hit.height / 2).toBe(frame.height / 2);
	}
});

it('never shrinks below the art when the icon is wider than the plate', () => {
	const hit = plateHitArea({ width: 300, height: 100 }, 1, 44);
	expect(hit).toEqual({ x: 0, y: -100, width: 300, height: 300 });
});
