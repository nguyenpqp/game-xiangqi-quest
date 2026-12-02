// Written by `node scripts/measure-pieces.ts` from `art/pieces/`.

/** The side of every layer image, in px. */
export const LAYER_SIZE = 128;

/** The shortest distance from a disc's centre to the edge of its paper face, over both discs. */
export const FACE_RADIUS = 48;

/** The [left, top, right, bottom) box of the pixels with alpha >= 1 in each icon and char layer. */
export const INK_BOXES: Readonly<Record<string, readonly [number, number, number, number]>> = {
	'char-black-advisor': [24, 30, 104, 97],
	'char-black-cannon': [20, 30, 107, 97],
	'char-black-chariot': [24, 20, 105, 109],
	'char-black-elephant': [23, 20, 105, 107],
	'char-black-general': [20, 28, 108, 100],
	'char-black-horse': [27, 23, 101, 105],
	'char-black-soldier': [24, 24, 103, 104],
	'char-red-advisor': [21, 32, 107, 97],
	'char-red-cannon': [23, 28, 105, 101],
	'char-red-chariot': [21, 22, 106, 107],
	'char-red-elephant': [24, 24, 105, 103],
	'char-red-general': [27, 24, 105, 103],
	'char-red-horse': [22, 28, 105, 101],
	'char-red-soldier': [26, 30, 102, 99],
	'icon-advisor': [20, 28, 108, 100],
	'icon-cannon': [20, 34, 108, 94],
	'icon-chariot': [20, 30, 108, 99],
	'icon-elephant': [20, 31, 108, 97],
	'icon-general': [28, 20, 100, 108],
	'icon-horse': [20, 20, 108, 107],
	'icon-soldier': [27, 20, 101, 108],
};
