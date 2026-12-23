import { ImageResponse } from "next/og";
import type { ReactElement, ReactNode } from "react";

import { getTentUiMarkSVG } from "@/components/tentui-mark";
import { SITE_INFO } from "@/config/site";
import { loadOgFonts } from "./fonts";
import { encodePng } from "./png";
import { decodeLosslessWebp } from "./webp-lossless";

export const OG_WIDTH = 1200;
export const OG_HEIGHT = 630;

/** Outer margin of every card. */
export const OG_MARGIN = 64;

// Tailwind blue-500, the site's primary colour.
const BLUE = "#2b7fff";
const INK = "#ffffff";
const INK_SOFT = "rgba(255, 255, 255, 0.84)";
const INK_QUIET = "rgba(255, 255, 255, 0.64)";

const GRID_LINE = "rgba(255, 255, 255, 0.09)";
const GRID_SIZE = 70;

// The published preview captures are 4:3 (see `COMPONENT_CAPTURE_FRAME`).
const PREVIEW_RATIO = 4 / 3;
const PREVIEW_HOST = "https://cdn.tentui.com/images/components";
const PREVIEW_TIMEOUT_MS = 4000;

// The page behind each capture, so a frame has a colour before its image and
// rounded corners never show a seam.
const PREVIEW_SURFACE = { light: "#ffffff", dark: "#0a0a0a" } as const;
const PREVIEW_MATTE = { light: 0xffffff, dark: 0x0a0a0a } as const;

export type OgTheme = keyof typeof PREVIEW_SURFACE;

export type OgPreview = { src: string; theme: OgTheme };

const SLUG = /^[a-z0-9]+(?:-[a-z0-9]+)*$/;

/** A registry slug from a query value, or null when it isn't one. */
export function parseSlug(value: string | null | undefined) {
	const slug = value?.trim().toLowerCase() ?? "";
	return slug.length <= 64 && SLUG.test(slug) ? slug : null;
}

/** "Wheel Picker" to "wheel-picker", for share URLs that predate `slug`. */
export function slugFromTitle(title: string) {
	return parseSlug(
		title
			.toLowerCase()
			.replace(/[^a-z0-9]+/g, "-")
			.replace(/^-+|-+$/g, ""),
	);
}

export function parseTheme(value: string | null): OgTheme {
	return value === "dark" ? "dark" : "light";
}

function toBase64(bytes: Uint8Array) {
	const CHUNK = 0x8000;
	let binary = "";
	for (let index = 0; index < bytes.length; index += CHUNK) {
		binary += String.fromCharCode(...bytes.subarray(index, index + CHUNK));
	}
	return btoa(binary);
}

// Satori reads these as they are; anything else has to be converted first.
const PASSTHROUGH_TYPES = new Set(["image/png", "image/jpeg"]);

// About twice the widest frame, so a capture stays sharp without carrying
// pixels the card can't show.
const PREVIEW_TARGET_WIDTH = 960;

/**
 * Fetches a component's published preview capture as a PNG data URI. The
 * captures are lossless WebP, which Satori can't read, so they are decoded
 * and re-encoded here. Resolves to null when the capture is missing, slow, or
 * unreadable, so the card falls back to its text-only layout instead of
 * failing.
 */
export async function loadPreview(
	slug: string | null,
	theme: OgTheme,
): Promise<OgPreview | null> {
	if (!slug) return null;

	try {
		const response = await fetch(`${PREVIEW_HOST}/${slug}-${theme}.webp`, {
			signal: AbortSignal.timeout(PREVIEW_TIMEOUT_MS),
		});
		if (!response.ok) return null;

		const type = response.headers.get("content-type")?.split(";")[0] ?? "";
		const bytes = new Uint8Array(await response.arrayBuffer());
		if (PASSTHROUGH_TYPES.has(type)) {
			return { src: `data:${type};base64,${toBase64(bytes)}`, theme };
		}

		const image = decodeLosslessWebp(bytes);
		const png = await encodePng(image, {
			scale: Math.max(1, Math.round(image.width / PREVIEW_TARGET_WIDTH)),
			matte: PREVIEW_MATTE[theme],
		});
		return { src: `data:image/png;base64,${toBase64(png)}`, theme };
	} catch {
		return null;
	}
}

// Words that read as cut off when an excerpt stops on them.
const DANGLING_WORDS =
	/(?:\s+(?:a|an|and|as|at|by|for|from|in|into|of|on|or|that|the|to|where|whose|with))+$/i;

// A comma is inside a list ("month, day, or year") when a short item and
// another comma follow it, or the closing "and"/"or" does. A cut there would
// stop mid-list. Clause openers such as "with" are not list items.
const LIST_ITEM_AHEAD =
	/^,\s(?:(?:and|or)\s|(?!(?:with|so|while|like)\s)(?:\S+\s){0,3}\S+,)/;

// A comma after "free" joins two adjectives ("free, source-available"), so the
// noun they describe is still to come.
const ADJECTIVE_BEHIND = /\bfree$/i;

/** Places a tagline may end, best first, with the shortest result each allows. */
const TAGLINE_BOUNDARIES = [
	// The end of a sentence.
	{ pattern: /[.!?](?=\s)/g, min: 16 },
	// The end of a clause.
	{ pattern: /,(?=\s)|\s[–—-](?=\s)/g, min: 28 },
	// Just before a relative clause, then just before a "with …" list.
	{ pattern: /\s(?=(?:that|where|whose|which)\s)/g, min: 28 },
	{ pattern: /\s(?=with\s)/g, min: 28 },
] as const;

/**
 * A short tagline from a longer description, never cut mid-word. It prefers a
 * complete thought: the whole text, then whole sentences, then whole clauses.
 * Only when none of those fit does it trim at a word and mark the cut with an
 * ellipsis.
 */
export function summarize(description: string, max: number) {
	const text = description.replace(/\s+/g, " ").trim();
	// A lone full stop reads heavier than the title above it.
	if (text.length <= max) return text.replace(/\.$/, "");

	const head = text.slice(0, max + 1);
	for (const { pattern, min } of TAGLINE_BOUNDARIES) {
		let end = -1;
		for (const match of head.matchAll(pattern)) {
			if (LIST_ITEM_AHEAD.test(text.slice(match.index))) continue;
			if (match[0] === "," && ADJECTIVE_BEHIND.test(head.slice(0, match.index)))
				continue;
			end = match.index;
		}
		if (end >= min) return head.slice(0, end).replace(/[\s,;:]+$/, "");
	}

	const space = head.lastIndexOf(" ");
	const excerpt = head
		.slice(0, space > 0 ? space : max)
		.replace(DANGLING_WORDS, "")
		.replace(/[\s,.;:–-]+$/, "");
	return `${excerpt}…`;
}

/** A title of at most `max` characters, cut between words when it is longer. */
export function clampTitle(value: string | null, max: number, fallback = "") {
	const text = value?.replace(/\s+/g, " ").trim() || fallback;
	if (text.length <= max) return text;

	const head = text.slice(0, max);
	const space = head.lastIndexOf(" ");
	const excerpt = (space > max / 2 ? head.slice(0, space) : head)
		.replace(DANGLING_WORDS, "")
		.replace(/[\s,.;:–-]+$/, "");
	return `${excerpt}…`;
}

// Rough advance widths for Inter Semi Bold, in em. They only have to be close
// enough to pick a title size, and they err wide so text never overflows.
const NARROW = new Set("iljI.,:;'|!".split(""));
const SLIM = new Set("ftr()[]/-".split(""));
const WIDE = new Set("mwMW@".split(""));

function charWidth(char: string) {
	if (char === " ") return 0.26;
	if (NARROW.has(char)) return 0.29;
	if (SLIM.has(char)) return 0.39;
	if (WIDE.has(char)) return 0.9;
	if (/[A-Z0-9]/.test(char)) return 0.69;
	return 0.59;
}

const TITLE_TRACKING = -0.045;

function measure(text: string) {
	let width = 0;
	for (const char of text) width += charWidth(char) + TITLE_TRACKING;
	return width;
}

function countLines(words: string[], maxEm: number) {
	let lines = 1;
	let line = 0;
	const space = charWidth(" ") + TITLE_TRACKING;
	for (const word of words) {
		const width = measure(word);
		if (width > maxEm) return Number.POSITIVE_INFINITY;
		if (line > 0 && line + space + width > maxEm) {
			lines += 1;
			line = width;
		} else {
			line += (line > 0 ? space : 0) + width;
		}
	}
	return lines;
}

/**
 * The largest size at which `title` wraps into `width` without breaking a
 * word and without growing taller than `maxHeight`.
 */
export function fitTitle(
	title: string,
	width: number,
	sizes: readonly number[],
	maxHeight: number,
) {
	const words = title.split(/\s+/).filter(Boolean);
	for (const size of sizes) {
		if (countLines(words, width / size) * size <= maxHeight) return size;
	}
	return sizes[sizes.length - 1] ?? 48;
}

/**
 * Swaps hyphens between letters for non-breaking ones, so a line never ends
 * on "wake-" with "up" below it.
 */
export function keepHyphens(text: string) {
	return text.replace(/(?<=\p{L})-(?=\p{L})/gu, "\u2011");
}

function markDataUri(color: string, opacity = 1) {
	const svg = getTentUiMarkSVG()
		.replaceAll("currentColor", color)
		.replace("<svg ", `<svg opacity="${opacity}" `);
	return `data:image/svg+xml;base64,${btoa(svg)}`;
}

/** Blue canvas with the faint blueprint grid from the site's social art. */
export function OgCanvas({ children }: { children: ReactNode }) {
	return (
		<div
			style={{
				background: BLUE,
				color: INK,
				display: "flex",
				fontFamily: "Inter",
				height: "100%",
				position: "relative",
				width: "100%",
			}}
		>
			<div
				style={{
					backgroundImage: `linear-gradient(to right, ${GRID_LINE} 2px, transparent 2px), linear-gradient(to bottom, ${GRID_LINE} 2px, transparent 2px)`,
					backgroundPosition: "-6px -36px",
					backgroundSize: `${GRID_SIZE}px ${GRID_SIZE}px`,
					display: "flex",
					height: "100%",
					left: 0,
					position: "absolute",
					top: 0,
					width: "100%",
				}}
			/>
			{children}
		</div>
	);
}

/** Pixel tent mark and wordmark. */
export function OgBrand() {
	return (
		<div style={{ alignItems: "flex-end", display: "flex", gap: 13 }}>
			{/* biome-ignore lint/performance/noImgElement: Satori renders plain img only. */}
			<img alt="" src={markDataUri(INK)} width={47} height={40} />
			<div
				style={{
					display: "flex",
					fontSize: 41,
					fontWeight: 500,
					letterSpacing: "-0.07em",
					lineHeight: 0.9,
				}}
			>
				{SITE_INFO.name}
			</div>
		</div>
	);
}

/** Oversized mark, bleeding off the bottom-right, for cards with no preview. */
export function OgWatermark() {
	return (
		// biome-ignore lint/performance/noImgElement: Satori renders plain img only.
		<img
			alt=""
			src={markDataUri(INK, 0.1)}
			width={520}
			height={444}
			style={{ bottom: -72, position: "absolute", right: -44 }}
		/>
	);
}

// Satori may break a line after the slash in "shadcn/ui" and leave "ui" on its
// own. Inter has no glyph for a word joiner, so text with a slash is set word by
// word in a wrapping row, which only breaks at spaces.
const hasSlash = (text: string) => /\S\/\S/.test(text);

// The advance of a space in Inter before tracking, in em.
const SPACE_WIDTH = 0.248;

function wordWrap(size: number, tracking: number) {
	return {
		columnGap: size * (SPACE_WIDTH + tracking),
		flexWrap: "wrap",
	} as const;
}

function splitWords(text: string) {
	return text.split(" ").map((word, index) => (
		// biome-ignore lint/suspicious/noArrayIndexKey: the words never reorder.
		<div key={index} style={{ display: "flex", whiteSpace: "nowrap" }}>
			{word}
		</div>
	));
}

export function OgTitle({
	children,
	size,
	width,
}: {
	children: string;
	size: number;
	width: number;
}) {
	// A single word wider than the column has to break to stay on the card.
	// Balancing is off for it: combined with breaking, it splits short words.
	const overlong = children
		.split(/\s+/)
		.some((word) => measure(word) * size > width);
	const byWord = !overlong && hasSlash(children);

	return (
		<div
			style={{
				display: "flex",
				fontSize: size,
				fontWeight: 600,
				letterSpacing: `${TITLE_TRACKING}em`,
				lineHeight: 1,
				// Short lines stack more evenly than a full line over one word.
				textWrap: overlong ? "wrap" : "balance",
				width,
				wordBreak: overlong ? "break-word" : "normal",
				...(byWord && wordWrap(size, TITLE_TRACKING)),
			}}
		>
			{byWord ? splitWords(children) : children}
		</div>
	);
}

const TAGLINE_TRACKING = -0.02;

export function OgTagline({
	children,
	size = 28,
	width,
}: {
	children: string;
	size?: number;
	width: number;
}) {
	return (
		<div
			style={{
				color: INK_SOFT,
				display: "flex",
				fontSize: size,
				fontWeight: 500,
				letterSpacing: `${TAGLINE_TRACKING}em`,
				lineHeight: 1.32,
				width,
				...(hasSlash(children) && wordWrap(size, TAGLINE_TRACKING)),
			}}
		>
			{hasSlash(children) ? splitWords(children) : children}
		</div>
	);
}

/** The quiet address line that closes every card. */
export function OgAddress({ path }: { path: string }) {
	return (
		<div
			style={{
				alignItems: "center",
				color: INK_QUIET,
				display: "flex",
				flexShrink: 0,
				fontSize: 23,
				fontWeight: 500,
				letterSpacing: "-0.015em",
				lineHeight: 1,
				whiteSpace: "nowrap",
			}}
		>
			<div style={{ color: INK_SOFT, display: "flex", flexShrink: 0 }}>
				tentui.com
			</div>
			<div style={{ display: "flex", flexShrink: 0 }}>{path}</div>
		</div>
	);
}

/** A small label above a title, such as "Blog". */
export function OgLabel({ children }: { children: string }) {
	return (
		<div style={{ display: "flex" }}>
			<div
				style={{
					background: "rgba(255, 255, 255, 0.18)",
					borderRadius: 9,
					display: "flex",
					fontSize: 23,
					fontWeight: 500,
					letterSpacing: "-0.02em",
					lineHeight: 1,
					padding: "9px 13px 10px",
				}}
			>
				{children}
			</div>
		</div>
	);
}

/**
 * A preview capture in a rounded frame, lifted off the canvas by the hard
 * offset shadow the site's social art uses.
 */
export function OgPreviewFrame({
	preview,
	width,
	radius = 30,
	shadow = 16,
	style,
}: {
	preview: OgPreview;
	width: number;
	radius?: number;
	shadow?: number;
	style?: React.CSSProperties;
}) {
	const height = Math.round(width / PREVIEW_RATIO);

	return (
		<div
			style={{
				background: PREVIEW_SURFACE[preview.theme],
				borderRadius: radius,
				boxShadow: `${shadow}px ${shadow + 2}px 0 rgba(255, 255, 255, 0.24)`,
				display: "flex",
				height,
				overflow: "hidden",
				width,
				...style,
			}}
		>
			{/* biome-ignore lint/performance/noImgElement: Satori renders plain img only. */}
			<img alt="" src={preview.src} width={width} height={height} />
		</div>
	);
}

// A week at the edge: long enough to make repeat crawls instant, short enough
// that a republished preview capture shows up without a new URL.
const CACHE_OK = "public, max-age=3600, s-maxage=604800";
// A card rendered without the preview it asked for is retried soon.
const CACHE_DEGRADED = "public, max-age=300, s-maxage=600";

type EdgeCache = { default?: Cache };

function getEdgeCache() {
	try {
		return (globalThis as { caches?: EdgeCache }).caches?.default ?? null;
	} catch {
		return null;
	}
}

/**
 * Serves `request` from the Cloudflare edge cache when it can, and otherwise
 * renders and stores it. The cache only exists on Workers behind a zone, so
 * everywhere else (local dev, preview deploys) this just renders.
 */
export async function cachedOgResponse(
	request: Request,
	render: () => Promise<Response>,
) {
	const cache = request.method === "GET" ? getEdgeCache() : null;
	if (!cache) return render();

	try {
		const hit = await cache.match(request);
		if (hit) return hit;
	} catch {
		return render();
	}

	const response = await render();
	if (response.ok) {
		try {
			await cache.put(request, response.clone());
		} catch {
			// A failed write only costs the next request a render.
		}
	}
	return response;
}

/** Renders a card to PNG. `text` lists every glyph for the font subset. */
export async function ogImageResponse(
	card: ReactElement,
	{ text, degraded = false }: { text: string; degraded?: boolean },
) {
	const fonts = await loadOgFonts(`${SITE_INFO.name}tentui.com/…${text}`);

	return new ImageResponse(card, {
		width: OG_WIDTH,
		height: OG_HEIGHT,
		// An empty array would replace next/og's bundled fallback font and fail.
		fonts: fonts.length > 0 ? fonts : undefined,
		headers: { "Cache-Control": degraded ? CACHE_DEGRADED : CACHE_OK },
	});
}
