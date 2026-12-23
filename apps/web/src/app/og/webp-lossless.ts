/**
 * A small decoder for lossless WebP (VP8L).
 *
 * The component preview captures on cdn.tentui.com are lossless WebP, and
 * Satori (the renderer behind `next/og`) only reads PNG, JPEG, and GIF. The OG
 * routes decode a capture here and hand it on as a PNG (see `png.ts`), so the
 * cards can show it without a WASM codec or a second copy of every image.
 *
 * It follows the WebP Lossless Bitstream Specification:
 * https://developers.google.com/speed/webp/docs/webp_lossless_bitstream_specification
 * Lossy (VP8) and animated files are not supported and throw.
 */

export type DecodedImage = {
	width: number;
	height: number;
	/** One 0xAARRGGBB value per pixel, row by row. */
	argb: Uint32Array;
};

// Refuse anything far beyond a preview capture before allocating for it.
const MAX_PIXELS = 4096 * 4096;

const MAX_CODE_LENGTH = 15;
const LOOKUP_BITS = 8;
const LOOKUP_SIZE = 1 << LOOKUP_BITS;

const LITERALS = 256;
const LENGTH_CODES = 24;
const DISTANCE_CODES = 40;

const CODE_LENGTH_ORDER = [
	17, 18, 0, 1, 2, 3, 4, 5, 16, 6, 7, 8, 9, 10, 11, 12, 13, 14, 15,
] as const;

// Short backward distances are coded as an (x, y) offset to a nearby pixel.
// Each entry packs one as `(dy << 4) | (8 - dx)`.
const DISTANCE_MAP = [
	0x18, 0x07, 0x17, 0x19, 0x28, 0x06, 0x27, 0x29, 0x16, 0x1a, 0x26, 0x2a, 0x38,
	0x05, 0x37, 0x39, 0x15, 0x1b, 0x36, 0x3a, 0x25, 0x2b, 0x48, 0x04, 0x47, 0x49,
	0x14, 0x1c, 0x35, 0x3b, 0x46, 0x4a, 0x24, 0x2c, 0x58, 0x45, 0x4b, 0x34, 0x3c,
	0x03, 0x57, 0x59, 0x13, 0x1d, 0x56, 0x5a, 0x23, 0x2d, 0x44, 0x4c, 0x55, 0x5b,
	0x33, 0x3d, 0x68, 0x02, 0x67, 0x69, 0x12, 0x1e, 0x66, 0x6a, 0x22, 0x2e, 0x54,
	0x5c, 0x43, 0x4d, 0x65, 0x6b, 0x32, 0x3e, 0x78, 0x01, 0x77, 0x79, 0x53, 0x5d,
	0x11, 0x1f, 0x64, 0x6c, 0x42, 0x4e, 0x76, 0x7a, 0x21, 0x2f, 0x75, 0x7b, 0x31,
	0x3f, 0x63, 0x6d, 0x52, 0x5e, 0x00, 0x74, 0x7c, 0x41, 0x4f, 0x10, 0x20, 0x62,
	0x6e, 0x30, 0x73, 0x7d, 0x51, 0x5f, 0x40, 0x72, 0x7e, 0x61, 0x6f, 0x50, 0x71,
	0x7f, 0x60, 0x70,
] as const;

class BitReader {
	private position: number;
	private readonly end: number;
	private value = 0;
	private count = 0;

	constructor(
		private readonly bytes: Uint8Array,
		start: number,
		end: number,
	) {
		this.position = start;
		this.end = end;
	}

	/** Tops the buffer up to at least 25 bits. Past the end it feeds zeros. */
	private fill() {
		while (this.count <= 24) {
			const byte = this.position < this.end ? this.bytes[this.position] : 0;
			this.position += 1;
			this.value |= (byte ?? 0) << this.count;
			this.count += 8;
		}
	}

	/** Reads up to 16 bits, least significant first. */
	read(bits: number) {
		if (bits === 0) return 0;
		this.fill();
		const result = this.value & ((1 << bits) - 1);
		this.value >>>= bits;
		this.count -= bits;
		return result;
	}

	peek(bits: number) {
		this.fill();
		return this.value & ((1 << bits) - 1);
	}

	skip(bits: number) {
		this.value >>>= bits;
		this.count -= bits;
	}

	/** True once more bits have been read than the chunk holds. */
	get overrun() {
		return this.position - (this.count >> 3) > this.end;
	}
}

/**
 * A canonical prefix code. Codes of up to 8 bits resolve in one table lookup;
 * longer ones walk the canonical counts bit by bit.
 */
class PrefixCode {
	/** The only symbol, when the code has one and so spends no bits. */
	private readonly single: number;
	private readonly lookup = new Uint16Array(LOOKUP_SIZE);
	private readonly lookupLength = new Uint8Array(LOOKUP_SIZE);
	private readonly counts = new Uint16Array(MAX_CODE_LENGTH + 1);
	private readonly symbols: Uint16Array;

	constructor(lengths: Uint8Array | number[]) {
		let used = 0;
		let last = 0;
		for (let symbol = 0; symbol < lengths.length; symbol += 1) {
			const length = lengths[symbol] ?? 0;
			if (length > 0) {
				this.counts[length] = (this.counts[length] ?? 0) + 1;
				used += 1;
				last = symbol;
			}
		}

		this.single = used <= 1 ? last : -1;
		this.symbols = new Uint16Array(used);
		if (used <= 1) return;

		// Symbols sorted by code length, then by value: the canonical order.
		const offsets = new Uint16Array(MAX_CODE_LENGTH + 2);
		for (let length = 1; length <= MAX_CODE_LENGTH; length += 1) {
			offsets[length + 1] = (offsets[length] ?? 0) + (this.counts[length] ?? 0);
		}
		const next = offsets.slice();
		for (let symbol = 0; symbol < lengths.length; symbol += 1) {
			const length = lengths[symbol] ?? 0;
			if (length > 0) {
				this.symbols[next[length] ?? 0] = symbol;
				next[length] = (next[length] ?? 0) + 1;
			}
		}

		// Short codes go into the lookup table, bit-reversed because the stream
		// is read least significant bit first.
		let code = 0;
		let index = 0;
		for (let length = 1; length <= LOOKUP_BITS; length += 1) {
			code <<= 1;
			for (let n = this.counts[length] ?? 0; n > 0; n -= 1) {
				let reversed = 0;
				for (let bit = 0; bit < length; bit += 1) {
					reversed |= ((code >> bit) & 1) << (length - 1 - bit);
				}
				const symbol = this.symbols[index] ?? 0;
				for (let slot = reversed; slot < LOOKUP_SIZE; slot += 1 << length) {
					this.lookup[slot] = symbol;
					this.lookupLength[slot] = length;
				}
				code += 1;
				index += 1;
			}
		}
	}

	read(reader: BitReader) {
		if (this.single >= 0) return this.single;

		const peeked = reader.peek(LOOKUP_BITS);
		const length = this.lookupLength[peeked] ?? 0;
		if (length > 0) {
			reader.skip(length);
			return this.lookup[peeked] ?? 0;
		}

		// Longer than the table covers: walk the canonical code one bit at a
		// time over a single peek.
		const window = reader.peek(MAX_CODE_LENGTH);
		let code = 0;
		let first = 0;
		let index = 0;
		for (let bits = 1; bits <= MAX_CODE_LENGTH; bits += 1) {
			code |= (window >> (bits - 1)) & 1;
			const count = this.counts[bits] ?? 0;
			if (code - first < count) {
				reader.skip(bits);
				return this.symbols[index + code - first] ?? 0;
			}
			index += count;
			first = (first + count) << 1;
			code <<= 1;
		}
		throw new Error("WebP: invalid prefix code");
	}
}

function readCodeLengths(reader: BitReader, alphabet: number) {
	const lengths = new Uint8Array(alphabet);

	if (reader.read(1) === 1) {
		// Simple code: one or two symbols, written out directly.
		const count = reader.read(1) + 1;
		const first = reader.read(reader.read(1) === 1 ? 8 : 1);
		if (first < alphabet) lengths[first] = 1;
		if (count === 2) {
			const second = reader.read(8);
			if (second < alphabet) lengths[second] = 1;
		}
		return lengths;
	}

	// Normal code: the code lengths are themselves prefix-coded.
	const lengthLengths = new Uint8Array(CODE_LENGTH_ORDER.length);
	const lengthCount = 4 + reader.read(4);
	for (let index = 0; index < lengthCount; index += 1) {
		lengthLengths[CODE_LENGTH_ORDER[index] ?? 0] = reader.read(3);
	}
	const lengthCode = new PrefixCode(lengthLengths);

	let remaining = alphabet;
	if (reader.read(1) === 1) {
		remaining = 2 + reader.read(2 + 2 * reader.read(3));
		if (remaining > alphabet) throw new Error("WebP: invalid code lengths");
	}

	let previous = 8;
	let symbol = 0;
	while (symbol < alphabet && remaining > 0) {
		remaining -= 1;
		const code = lengthCode.read(reader);
		if (code < 16) {
			lengths[symbol] = code;
			symbol += 1;
			if (code !== 0) previous = code;
			continue;
		}

		let repeat: number;
		let value = 0;
		if (code === 16) {
			repeat = 3 + reader.read(2);
			value = previous;
		} else if (code === 17) {
			repeat = 3 + reader.read(3);
		} else {
			repeat = 11 + reader.read(7);
		}
		if (symbol + repeat > alphabet) throw new Error("WebP: invalid run");
		lengths.fill(value, symbol, symbol + repeat);
		symbol += repeat;
	}

	return lengths;
}

type PrefixGroup = {
	green: PrefixCode;
	red: PrefixCode;
	blue: PrefixCode;
	alpha: PrefixCode;
	distance: PrefixCode;
};

/** Expands a length or distance prefix symbol into its value. */
function readPrefixedValue(reader: BitReader, symbol: number) {
	if (symbol < 4) return symbol + 1;
	const extraBits = (symbol - 2) >> 1;
	const offset = (2 + (symbol & 1)) << extraBits;
	return offset + reader.read(extraBits) + 1;
}

function subSize(size: number, bits: number) {
	return (size + (1 << bits) - 1) >> bits;
}

/**
 * Decodes one entropy-coded image. Only the main image (`isMain`) may split
 * into several prefix-code groups through an entropy image.
 */
function decodePixels(
	reader: BitReader,
	width: number,
	height: number,
	isMain: boolean,
) {
	let cacheBits = 0;
	if (reader.read(1) === 1) {
		cacheBits = reader.read(4);
		if (cacheBits < 1 || cacheBits > 11) {
			throw new Error("WebP: invalid colour cache");
		}
	}
	const cacheSize = cacheBits > 0 ? 1 << cacheBits : 0;
	const cache = cacheBits > 0 ? new Uint32Array(cacheSize) : null;
	const cacheShift = 32 - cacheBits;

	let groupBits = 0;
	let groupWidth = 0;
	let groupMap: Uint32Array | null = null;
	let groupCount = 1;
	if (isMain && reader.read(1) === 1) {
		groupBits = reader.read(3) + 2;
		groupWidth = subSize(width, groupBits);
		groupMap = decodePixels(
			reader,
			groupWidth,
			subSize(height, groupBits),
			false,
		);
		for (let index = 0; index < groupMap.length; index += 1) {
			const group = ((groupMap[index] ?? 0) >> 8) & 0xffff;
			groupMap[index] = group;
			if (group >= groupCount) groupCount = group + 1;
		}
	}

	const groups: PrefixGroup[] = [];
	for (let index = 0; index < groupCount; index += 1) {
		groups.push({
			green: new PrefixCode(
				readCodeLengths(reader, LITERALS + LENGTH_CODES + cacheSize),
			),
			red: new PrefixCode(readCodeLengths(reader, LITERALS)),
			blue: new PrefixCode(readCodeLengths(reader, LITERALS)),
			alpha: new PrefixCode(readCodeLengths(reader, LITERALS)),
			distance: new PrefixCode(readCodeLengths(reader, DISTANCE_CODES)),
		});
	}

	const total = width * height;
	const pixels = new Uint32Array(total);
	const groupMask = (1 << groupBits) - 1;
	let group = groups[0] as PrefixGroup;
	let position = 0;
	let x = 0;
	let y = 0;

	while (position < total) {
		if (groupMap && ((x & groupMask) === 0 || x === 0)) {
			const index =
				groupMap[(y >> groupBits) * groupWidth + (x >> groupBits)] ?? 0;
			group = groups[index] as PrefixGroup;
		}

		const symbol = group.green.read(reader);

		if (symbol < LITERALS) {
			const red = group.red.read(reader);
			const blue = group.blue.read(reader);
			const alpha = group.alpha.read(reader);
			const argb = ((alpha << 24) | (red << 16) | (symbol << 8) | blue) >>> 0;
			pixels[position] = argb;
			if (cache) cache[Math.imul(argb, 0x1e35a7bd) >>> cacheShift] = argb;
			position += 1;
			x += 1;
			if (x === width) {
				x = 0;
				y += 1;
			}
			continue;
		}

		if (symbol < LITERALS + LENGTH_CODES) {
			const length = readPrefixedValue(reader, symbol - LITERALS);
			const code = readPrefixedValue(reader, group.distance.read(reader));
			let distance = code - 120;
			if (code <= 120) {
				const packed = DISTANCE_MAP[code - 1] ?? 0;
				distance = (packed >> 4) * width + (8 - (packed & 0xf));
				if (distance < 1) distance = 1;
			}
			if (distance > position || position + length > total) {
				throw new Error("WebP: invalid backward reference");
			}

			for (let index = 0; index < length; index += 1) {
				const argb = pixels[position - distance] ?? 0;
				pixels[position] = argb;
				if (cache) cache[Math.imul(argb, 0x1e35a7bd) >>> cacheShift] = argb;
				position += 1;
			}
			x += length;
			while (x >= width) {
				x -= width;
				y += 1;
			}
			if (groupMap && position < total) {
				const index =
					groupMap[(y >> groupBits) * groupWidth + (x >> groupBits)] ?? 0;
				group = groups[index] as PrefixGroup;
			}
			continue;
		}

		const index = symbol - LITERALS - LENGTH_CODES;
		if (!cache || index >= cacheSize) throw new Error("WebP: invalid symbol");
		pixels[position] = cache[index] ?? 0;
		position += 1;
		x += 1;
		if (x === width) {
			x = 0;
			y += 1;
		}
	}

	if (reader.overrun) throw new Error("WebP: truncated image data");
	return pixels;
}

/** Adds two pixels channel by channel, each wrapping at 256. */
function addPixels(a: number, b: number) {
	const alphaGreen = (a & 0xff00ff00) + (b & 0xff00ff00);
	const redBlue = (a & 0x00ff00ff) + (b & 0x00ff00ff);
	return ((alphaGreen & 0xff00ff00) | (redBlue & 0x00ff00ff)) >>> 0;
}

/** Averages two pixels channel by channel, rounding down. */
function average(a: number, b: number) {
	return ((((a ^ b) & 0xfefefefe) >>> 1) + (a & b)) >>> 0;
}

function clamp(value: number) {
	return value < 0 ? 0 : value > 255 ? 255 : value;
}

function channelDistance(a: number, b: number) {
	return (
		Math.abs((a >>> 24) - (b >>> 24)) +
		Math.abs(((a >> 16) & 0xff) - ((b >> 16) & 0xff)) +
		Math.abs(((a >> 8) & 0xff) - ((b >> 8) & 0xff)) +
		Math.abs((a & 0xff) - (b & 0xff))
	);
}

/** Whichever of left and top is closer to the gradient `left + top - topLeft`. */
function select(left: number, top: number, topLeft: number) {
	return channelDistance(top, topLeft) < channelDistance(left, topLeft)
		? left
		: top;
}

function clampAddSubtractFull(left: number, top: number, topLeft: number) {
	const alpha = clamp((left >>> 24) + (top >>> 24) - (topLeft >>> 24));
	const red = clamp(
		((left >> 16) & 0xff) + ((top >> 16) & 0xff) - ((topLeft >> 16) & 0xff),
	);
	const green = clamp(
		((left >> 8) & 0xff) + ((top >> 8) & 0xff) - ((topLeft >> 8) & 0xff),
	);
	const blue = clamp((left & 0xff) + (top & 0xff) - (topLeft & 0xff));
	return ((alpha << 24) | (red << 16) | (green << 8) | blue) >>> 0;
}

/** `value + (value - other) / 2`, truncating toward zero as C division does. */
function addHalfDifference(value: number, other: number) {
	return clamp(value + (((value - other) / 2) | 0));
}

function clampAddSubtractHalf(mean: number, topLeft: number) {
	const alpha = addHalfDifference(mean >>> 24, topLeft >>> 24);
	const red = addHalfDifference((mean >> 16) & 0xff, (topLeft >> 16) & 0xff);
	const green = addHalfDifference((mean >> 8) & 0xff, (topLeft >> 8) & 0xff);
	const blue = addHalfDifference(mean & 0xff, topLeft & 0xff);
	return ((alpha << 24) | (red << 16) | (green << 8) | blue) >>> 0;
}

const OPAQUE_BLACK = 0xff000000;

function predict(
	pixels: Uint32Array,
	position: number,
	width: number,
	mode: number,
) {
	const left = pixels[position - 1] ?? 0;
	const top = pixels[position - width] ?? 0;
	const topLeft = pixels[position - width - 1] ?? 0;
	// For the last pixel of a row this is the first pixel of the current row,
	// which is what the format specifies.
	const topRight = pixels[position - width + 1] ?? 0;

	switch (mode) {
		case 0:
			return OPAQUE_BLACK;
		case 1:
			return left;
		case 2:
			return top;
		case 3:
			return topRight;
		case 4:
			return topLeft;
		case 5:
			return average(average(left, topRight), top);
		case 6:
			return average(left, topLeft);
		case 7:
			return average(left, top);
		case 8:
			return average(topLeft, top);
		case 9:
			return average(top, topRight);
		case 10:
			return average(average(left, topLeft), average(top, topRight));
		case 11:
			return select(left, top, topLeft);
		case 12:
			return clampAddSubtractFull(left, top, topLeft);
		case 13:
			return clampAddSubtractHalf(average(left, top), topLeft);
		default:
			return OPAQUE_BLACK;
	}
}

type Transform =
	| { type: "predictor"; bits: number; width: number; data: Uint32Array }
	| { type: "colour"; bits: number; width: number; data: Uint32Array }
	| { type: "subtract-green" }
	| { type: "palette"; bits: number; width: number; table: Uint32Array };

function undoPredictor(
	pixels: Uint32Array,
	width: number,
	height: number,
	bits: number,
	data: Uint32Array,
) {
	const blockWidth = subSize(width, bits);

	// The first row and column have fixed predictors.
	pixels[0] = addPixels(pixels[0] ?? 0, OPAQUE_BLACK);
	for (let x = 1; x < width; x += 1) {
		pixels[x] = addPixels(pixels[x] ?? 0, pixels[x - 1] ?? 0);
	}

	for (let y = 1; y < height; y += 1) {
		const row = y * width;
		pixels[row] = addPixels(pixels[row] ?? 0, pixels[row - width] ?? 0);
		const blockRow = (y >> bits) * blockWidth;
		for (let x = 1; x < width; x += 1) {
			const mode = ((data[blockRow + (x >> bits)] ?? 0) >> 8) & 0xf;
			const position = row + x;
			pixels[position] = addPixels(
				pixels[position] ?? 0,
				predict(pixels, position, width, mode),
			);
		}
	}
}

function colourDelta(multiplier: number, channel: number) {
	return (((multiplier << 24) >> 24) * ((channel << 24) >> 24)) >> 5;
}

function undoColour(
	pixels: Uint32Array,
	width: number,
	height: number,
	bits: number,
	data: Uint32Array,
) {
	const blockWidth = subSize(width, bits);
	for (let y = 0; y < height; y += 1) {
		const blockRow = (y >> bits) * blockWidth;
		for (let x = 0; x < width; x += 1) {
			const element = data[blockRow + (x >> bits)] ?? 0;
			const position = y * width + x;
			const argb = pixels[position] ?? 0;
			const green = (argb >> 8) & 0xff;
			const red =
				(((argb >> 16) & 0xff) + colourDelta(element & 0xff, green)) & 0xff;
			const blue =
				((argb & 0xff) +
					colourDelta((element >> 8) & 0xff, green) +
					colourDelta((element >> 16) & 0xff, red)) &
				0xff;
			pixels[position] = ((argb & 0xff00ff00) | (red << 16) | blue) >>> 0;
		}
	}
}

function undoSubtractGreen(pixels: Uint32Array) {
	for (let position = 0; position < pixels.length; position += 1) {
		const argb = pixels[position] ?? 0;
		const green = (argb >> 8) & 0xff;
		const redBlue =
			((argb & 0x00ff00ff) + ((green << 16) | green)) & 0x00ff00ff;
		pixels[position] = ((argb & 0xff00ff00) | redBlue) >>> 0;
	}
}

/** Looks each index up in the palette, unpacking bundled indices first. */
function undoPalette(
	packed: Uint32Array,
	width: number,
	height: number,
	bits: number,
	table: Uint32Array,
) {
	const pixels = new Uint32Array(width * height);
	const packedWidth = subSize(width, bits);
	const indexBits = 8 >> bits;
	const indexMask = (1 << indexBits) - 1;
	const positionMask = (1 << bits) - 1;

	for (let y = 0; y < height; y += 1) {
		for (let x = 0; x < width; x += 1) {
			const bundle = ((packed[y * packedWidth + (x >> bits)] ?? 0) >> 8) & 0xff;
			const index = (bundle >> ((x & positionMask) * indexBits)) & indexMask;
			pixels[y * width + x] = table[index] ?? 0;
		}
	}
	return pixels;
}

/** The bounds of the VP8L chunk inside a RIFF/WebP file. */
function findLosslessChunk(bytes: Uint8Array) {
	const tag = (offset: number) =>
		String.fromCharCode(...bytes.subarray(offset, offset + 4));
	if (bytes.length < 20 || tag(0) !== "RIFF" || tag(8) !== "WEBP") {
		throw new Error("WebP: not a WebP file");
	}

	const view = new DataView(bytes.buffer, bytes.byteOffset, bytes.byteLength);
	let offset = 12;
	while (offset + 8 <= bytes.length) {
		const size = view.getUint32(offset + 4, true);
		const start = offset + 8;
		if (tag(offset) === "VP8L") {
			return { start, end: Math.min(start + size, bytes.length) };
		}
		// Chunks are padded to an even length.
		offset = start + size + (size & 1);
	}
	throw new Error("WebP: no lossless image data");
}

export function decodeLosslessWebp(
	input: ArrayBuffer | Uint8Array,
): DecodedImage {
	const bytes = input instanceof Uint8Array ? input : new Uint8Array(input);
	const { start, end } = findLosslessChunk(bytes);
	const reader = new BitReader(bytes, start, end);

	if (reader.read(8) !== 0x2f) throw new Error("WebP: bad signature");
	const width = reader.read(14) + 1;
	const height = reader.read(14) + 1;
	reader.read(1); // Alpha hint; the pixels carry the real alpha.
	if (reader.read(3) !== 0) throw new Error("WebP: unsupported version");
	if (width * height > MAX_PIXELS) throw new Error("WebP: image too large");

	// Transforms are listed in the order the encoder applied them.
	const transforms: Transform[] = [];
	const seen = new Set<number>();
	let codedWidth = width;
	while (reader.read(1) === 1) {
		const type = reader.read(2);
		if (seen.has(type)) throw new Error("WebP: repeated transform");
		seen.add(type);

		if (type === 0 || type === 1) {
			const bits = reader.read(3) + 2;
			const data = decodePixels(
				reader,
				subSize(codedWidth, bits),
				subSize(height, bits),
				false,
			);
			transforms.push({
				type: type === 0 ? "predictor" : "colour",
				bits,
				width: codedWidth,
				data,
			});
		} else if (type === 2) {
			transforms.push({ type: "subtract-green" });
		} else {
			const size = reader.read(8) + 1;
			const table = decodePixels(reader, size, 1, false);
			// The palette is stored as differences between neighbours.
			for (let index = 1; index < size; index += 1) {
				table[index] = addPixels(table[index] ?? 0, table[index - 1] ?? 0);
			}
			const bits = size <= 2 ? 3 : size <= 4 ? 2 : size <= 16 ? 1 : 0;
			transforms.push({ type: "palette", bits, width: codedWidth, table });
			codedWidth = subSize(codedWidth, bits);
		}
	}

	let argb = decodePixels(reader, codedWidth, height, true);

	for (let index = transforms.length - 1; index >= 0; index -= 1) {
		const transform = transforms[index] as Transform;
		if (transform.type === "predictor") {
			undoPredictor(
				argb,
				transform.width,
				height,
				transform.bits,
				transform.data,
			);
		} else if (transform.type === "colour") {
			undoColour(argb, transform.width, height, transform.bits, transform.data);
		} else if (transform.type === "subtract-green") {
			undoSubtractGreen(argb);
		} else {
			argb = undoPalette(
				argb,
				transform.width,
				height,
				transform.bits,
				transform.table,
			);
		}
	}

	return { width, height, argb };
}
