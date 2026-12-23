import type { DecodedImage } from "./webp-lossless";

const SIGNATURE = [137, 80, 78, 71, 13, 10, 26, 10] as const;

const CRC_TABLE = new Uint32Array(256);
for (let index = 0; index < 256; index += 1) {
	let value = index;
	for (let bit = 0; bit < 8; bit += 1) {
		value = value & 1 ? 0xedb88320 ^ (value >>> 1) : value >>> 1;
	}
	CRC_TABLE[index] = value >>> 0;
}

function crc32(bytes: Uint8Array) {
	let crc = 0xffffffff;
	for (let index = 0; index < bytes.length; index += 1) {
		crc = (CRC_TABLE[(crc ^ (bytes[index] ?? 0)) & 0xff] ?? 0) ^ (crc >>> 8);
	}
	return (crc ^ 0xffffffff) >>> 0;
}

function chunk(type: string, data: Uint8Array) {
	const bytes = new Uint8Array(12 + data.length);
	const view = new DataView(bytes.buffer);
	view.setUint32(0, data.length);
	for (let index = 0; index < 4; index += 1) {
		bytes[4 + index] = type.charCodeAt(index);
	}
	bytes.set(data, 8);
	view.setUint32(8 + data.length, crc32(bytes.subarray(4, 8 + data.length)));
	return bytes;
}

/** zlib-wraps `data` with the platform's native deflate. */
async function deflate(data: Uint8Array<ArrayBuffer>) {
	const stream = new Blob([data])
		.stream()
		.pipeThrough(new CompressionStream("deflate"));
	return new Uint8Array(await new Response(stream).arrayBuffer());
}

/**
 * Encodes a decoded image as an opaque 8-bit RGB PNG, shrunk by the whole
 * number `scale` with a box filter. Any transparency is flattened onto
 * `matte` (0xRRGGBB).
 */
export async function encodePng(
	{ width, height, argb }: DecodedImage,
	{ scale = 1, matte = 0xffffff }: { scale?: number; matte?: number } = {},
) {
	const step = Math.max(1, Math.floor(scale));
	const outWidth = Math.max(1, Math.floor(width / step));
	const outHeight = Math.max(1, Math.floor(height / step));
	const matteRed = (matte >> 16) & 0xff;
	const matteGreen = (matte >> 8) & 0xff;
	const matteBlue = matte & 0xff;
	const samples = step * step;

	// Each scanline is one filter byte followed by RGB triples. The Up filter
	// (2) stores the difference from the row above, which suits flat UI.
	const stride = 1 + outWidth * 3;
	const raw = new Uint8Array(stride * outHeight);
	const row = new Uint8Array(outWidth * 3);
	const previous = new Uint8Array(outWidth * 3);

	for (let y = 0; y < outHeight; y += 1) {
		for (let x = 0; x < outWidth; x += 1) {
			let red = 0;
			let green = 0;
			let blue = 0;
			for (let dy = 0; dy < step; dy += 1) {
				const start = (y * step + dy) * width + x * step;
				for (let dx = 0; dx < step; dx += 1) {
					const pixel = argb[start + dx] ?? 0;
					const alpha = pixel >>> 24;
					if (alpha === 255) {
						red += (pixel >> 16) & 0xff;
						green += (pixel >> 8) & 0xff;
						blue += pixel & 0xff;
					} else {
						const rest = 255 - alpha;
						red += (((pixel >> 16) & 0xff) * alpha + matteRed * rest) / 255;
						green += (((pixel >> 8) & 0xff) * alpha + matteGreen * rest) / 255;
						blue += ((pixel & 0xff) * alpha + matteBlue * rest) / 255;
					}
				}
			}
			row[x * 3] = Math.round(red / samples);
			row[x * 3 + 1] = Math.round(green / samples);
			row[x * 3 + 2] = Math.round(blue / samples);
		}

		const offset = y * stride;
		raw[offset] = 2;
		for (let index = 0; index < row.length; index += 1) {
			raw[offset + 1 + index] = (row[index] ?? 0) - (previous[index] ?? 0);
		}
		previous.set(row);
	}

	const header = new Uint8Array(13);
	const view = new DataView(header.buffer);
	view.setUint32(0, outWidth);
	view.setUint32(4, outHeight);
	header[8] = 8; // Bit depth.
	header[9] = 2; // Colour type: RGB.

	const parts = [
		Uint8Array.from(SIGNATURE),
		chunk("IHDR", header),
		chunk("IDAT", await deflate(raw)),
		chunk("IEND", new Uint8Array(0)),
	];
	const png = new Uint8Array(
		parts.reduce((total, part) => total + part.length, 0),
	);
	let offset = 0;
	for (const part of parts) {
		png.set(part, offset);
		offset += part.length;
	}
	return png;
}
