/**
 * Measures the piece layer art and writes `src/game/config/piece-art.ts`.
 * Run it after any change in `art/pieces/`: `node scripts/measure-pieces.ts`.
 */
import { readdirSync, readFileSync, writeFileSync } from 'node:fs';
import { inflateSync } from 'node:zlib';

const ART = 'art/pieces';
const OUT = 'src/game/config/piece-art.ts';
/** A pixel with any alpha counts as ink. */
const INK_ALPHA = 1;
/** A face pixel differs from the face's centre colour by less than this sum of RGB steps. */
const FACE_TOLERANCE = 60;

interface Rgba {
	readonly width: number;
	readonly height: number;
	readonly data: Uint8Array;
}

/** Decodes a non-interlaced 8-bit RGBA PNG, the only kind the layer art uses. */
function readPng(path: string): Rgba {
	const file = readFileSync(path);
	let width = 0;
	let height = 0;
	const idat: Buffer[] = [];
	for (let at = 8; at < file.length; ) {
		const length = file.readUInt32BE(at);
		const type = file.toString('latin1', at + 4, at + 8);
		const body = file.subarray(at + 8, at + 8 + length);
		if (type === 'IHDR') {
			width = body.readUInt32BE(0);
			height = body.readUInt32BE(4);
			if (body[8] !== 8 || body[9] !== 6 || body[12] !== 0) {
				throw new Error(`${path}: not a non-interlaced 8-bit RGBA PNG`);
			}
		} else if (type === 'IDAT') idat.push(body);
		at += 12 + length;
	}
	const raw = inflateSync(Buffer.concat(idat));
	const stride = width * 4;
	const data = new Uint8Array(height * stride);
	for (let y = 0; y < height; y++) {
		const filter = raw[y * (stride + 1)];
		for (let x = 0; x < stride; x++) {
			const v = raw[y * (stride + 1) + 1 + x] as number;
			const a = x >= 4 ? (data[y * stride + x - 4] as number) : 0;
			const b = y > 0 ? (data[(y - 1) * stride + x] as number) : 0;
			const c = x >= 4 && y > 0 ? (data[(y - 1) * stride + x - 4] as number) : 0;
			let p = 0;
			if (filter === 1) p = a;
			else if (filter === 2) p = b;
			else if (filter === 3) p = (a + b) >> 1;
			else if (filter === 4) {
				const e = a + b - c;
				const da = Math.abs(e - a);
				const db = Math.abs(e - b);
				const dc = Math.abs(e - c);
				p = da <= db && da <= dc ? a : db <= dc ? b : c;
			}
			data[y * stride + x] = (v + p) & 0xff;
		}
	}
	return { width, height, data };
}

/** The [left, top, right, bottom) box of every pixel with ink. */
function inkBox({ width, height, data }: Rgba): [number, number, number, number] {
	let box: [number, number, number, number] = [width, height, 0, 0];
	for (let y = 0; y < height; y++) {
		for (let x = 0; x < width; x++) {
			if ((data[(y * width + x) * 4 + 3] as number) < INK_ALPHA) continue;
			box = [
				Math.min(box[0], x),
				Math.min(box[1], y),
				Math.max(box[2], x + 1),
				Math.max(box[3], y + 1),
			];
		}
	}
	return box;
}

/** The shortest distance from the disc's centre to a pixel unlike the centre, over 64 rays in half-px steps. */
function faceRadius({ width, height, data }: Rgba): number {
	const cx = width / 2;
	const cy = height / 2;
	const rgb = (x: number, y: number) =>
		[0, 1, 2].map((i) => data[(y * width + x) * 4 + i] as number);
	const centre = rgb(cx, cy);
	let shortest = Infinity;
	for (let k = 0; k < 64; k++) {
		const angle = (k / 64) * 2 * Math.PI;
		for (let r = 0; r < width / 2; r += 0.5) {
			const p = rgb(Math.round(cx + r * Math.cos(angle)), Math.round(cy + r * Math.sin(angle)));
			if (p.reduce((sum, v, i) => sum + Math.abs(v - (centre[i] as number)), 0) >= FACE_TOLERANCE) {
				shortest = Math.min(shortest, r);
				break;
			}
		}
	}
	return shortest;
}

const files = readdirSync(ART)
	.filter((f) => f.endsWith('.png'))
	.sort();
const boxes = files
	.filter((f) => f.startsWith('icon-') || f.startsWith('char-'))
	.map((f) => `\t'${f.slice(0, -4)}': [${inkBox(readPng(`${ART}/${f}`)).join(', ')}],`);
const face = Math.min(
	...files.filter((f) => f.startsWith('disc-')).map((f) => faceRadius(readPng(`${ART}/${f}`))),
);

writeFileSync(
	OUT,
	`// Written by \`node scripts/measure-pieces.ts\` from \`${ART}/\`.

/** The side of every layer image, in px. */
export const LAYER_SIZE = 128;

/** The shortest distance from a disc's centre to the edge of its paper face, over both discs. */
export const FACE_RADIUS = ${face};

/** The [left, top, right, bottom) box of the pixels with alpha >= ${INK_ALPHA} in each icon and char layer. */
export const INK_BOXES: Readonly<Record<string, readonly [number, number, number, number]>> = {
${boxes.join('\n')}
};
`,
);
