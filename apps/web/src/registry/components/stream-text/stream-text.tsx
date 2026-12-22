"use client";

import {
	type ComponentProps,
	type CSSProperties,
	Fragment,
	memo,
	type ReactNode,
	useEffect,
	useLayoutEffect,
	useMemo,
	useRef,
	useState,
	useSyncExternalStore,
} from "react";

import { cn } from "@/lib/utils";

/* -------------------------------------------------------------------------------------------------
 * Motion constants
 * -----------------------------------------------------------------------------------------------*/

/** Fade + drift duration for each newly revealed token. */
const TOKEN_FADE_MS = 180;
/** Delay between tokens revealed in the same frame. */
const TOKEN_STAGGER_MS = 15;
/** Upward drift, in px, that each token settles out of. */
const TOKEN_DRIFT_PX = 1;
/** A burst never staggers longer than this many steps, so huge chunks still land quickly. */
const MAX_STAGGER_STEPS = 12;
/** Longest frame the reveal clock accepts, so a backgrounded tab doesn't dump its backlog at once. */
const MAX_FRAME_MS = 100;
/** The caret holds solid this long after the last token before it starts blinking. */
const CARET_REST_MS = 500;
/** One blink: 500ms on, 500ms off. */
const CARET_BLINK_MS = 1000;
/** Strong ease-out (quint-ish): tokens arrive fast and settle softly. */
const EASE_OUT = "cubic-bezier(0.23, 1, 0.32, 1)";

const REDUCED_MOTION_QUERY = "(prefers-reduced-motion: reduce)";

/* -------------------------------------------------------------------------------------------------
 * Types
 * -----------------------------------------------------------------------------------------------*/

export type StreamTextGranularity = "word" | "character";

export interface StreamTextProps
	extends Omit<ComponentProps<"div">, "children"> {
	/**
	 * The text received so far. Append to it as chunks arrive. A string that
	 * doesn't start with what is already on screen is treated as new text: the
	 * queue clears and the reveal starts over.
	 */
	text: string;
	/**
	 * Set when the stream has finished. The queue drains at `speed`, then the
	 * caret hides, `aria-busy` turns `false`, and `onComplete` fires.
	 * Mounting with `done` already set shows the text at once, without motion.
	 * @default false
	 */
	done?: boolean;
	/**
	 * Most tokens revealed per second. Bursts are queued and stream out evenly
	 * at this rate. Pass `Infinity` to reveal each chunk as soon as it arrives.
	 * @default 60
	 */
	speed?: number;
	/**
	 * Reveal by whole words (a trailing half-word waits for the rest), or by
	 * characters (grapheme clusters, so emoji never split).
	 * @default "word"
	 */
	granularity?: StreamTextGranularity;
	/**
	 * Show a caret after the last revealed token while streaming. It stays solid
	 * while text arrives, blinks when the stream pauses, and hides when done.
	 * @default false
	 */
	cursor?: boolean;
	/**
	 * Render the text as streaming-safe Markdown: headings, paragraphs, bold,
	 * italic, strikethrough, inline code, links, nested lists, blockquotes,
	 * fenced code blocks, tables and rules. Unclosed syntax renders as if it
	 * were already closed, so markers never flash on screen. When `false`, the
	 * text renders as-is with line breaks preserved.
	 * @default true
	 */
	markdown?: boolean;
	/**
	 * Reserve this much height up front (e.g. the expected answer height), so
	 * content below the stream doesn't move while it grows.
	 */
	minHeight?: CSSProperties["minHeight"];
	/** Called once when `done` is set and every queued token has been revealed. */
	onComplete?: () => void;
}

/* -------------------------------------------------------------------------------------------------
 * Reduced motion
 * -----------------------------------------------------------------------------------------------*/

function subscribeReducedMotion(onChange: () => void) {
	const query = window.matchMedia(REDUCED_MOTION_QUERY);
	query.addEventListener("change", onChange);
	return () => query.removeEventListener("change", onChange);
}

function usePrefersReducedMotion() {
	return useSyncExternalStore(
		subscribeReducedMotion,
		() => window.matchMedia(REDUCED_MOTION_QUERY).matches,
		() => false,
	);
}

/* -------------------------------------------------------------------------------------------------
 * Reveal queue
 * -----------------------------------------------------------------------------------------------*/

/** A revealed token: source offsets [start, end) and when its fade starts. */
interface RevealEntry {
	start: number;
	end: number;
	at: number;
}

interface RevealSnapshot {
	/** The text the snapshot was taken against. */
	text: string;
	/** Source offset everything before which is revealed. */
	end: number;
	/** Tokens still fading in. Everything before `settled` is at rest. */
	log: RevealEntry[];
	settled: number;
	/** Bumps when the text is replaced, so the content remounts cleanly. */
	generation: number;
	/** True when nothing is queued. */
	idle: boolean;
}

interface RevealEngine extends RevealSnapshot {
	budget: number;
	last: number | null;
	raf: number;
}

const WHITESPACE = /\s/;

let graphemeSegmenter: Intl.Segmenter | null | undefined;

/** Length (UTF-16 units) of the grapheme cluster starting at `index`. */
function graphemeLength(text: string, index: number) {
	if (graphemeSegmenter === undefined) {
		graphemeSegmenter =
			typeof Intl !== "undefined" && "Segmenter" in Intl
				? new Intl.Segmenter(undefined, { granularity: "grapheme" })
				: null;
	}
	if (graphemeSegmenter) {
		const first = graphemeSegmenter
			.segment(text.slice(index, index + 32))
			[Symbol.iterator]()
			.next();
		if (!first.done) return first.value.segment.length;
	}
	const code = text.charCodeAt(index);
	return code >= 0xd800 && code <= 0xdbff ? 2 : 1;
}

/**
 * How far the reveal may go. While streaming, trailing whitespace waits for
 * the next token and, by word, so does a half-received last word.
 */
function revealTarget(
	text: string,
	done: boolean,
	granularity: StreamTextGranularity,
) {
	if (done) return text.length;
	if (granularity === "word" && text && !WHITESPACE.test(text.at(-1) ?? "")) {
		const lastWord = /\S+$/.exec(text);
		const cut = lastWord ? lastWord.index : text.length;
		return text.slice(0, cut).trimEnd().length;
	}
	return text.trimEnd().length;
}

/** End offset of the token after `position`: leading whitespace plus one word or grapheme. */
function nextBoundary(
	text: string,
	position: number,
	target: number,
	granularity: StreamTextGranularity,
) {
	let index = position;
	while (index < target && WHITESPACE.test(text[index] ?? "")) index++;
	if (index >= target) return target;
	if (granularity === "character") {
		return Math.min(target, index + graphemeLength(text, index));
	}
	while (index < target && !WHITESPACE.test(text[index] ?? "")) index++;
	return index;
}

function snapshotOf(engine: RevealEngine): RevealSnapshot {
	return {
		text: engine.text,
		end: engine.end,
		log: engine.log.slice(),
		settled: engine.settled,
		generation: engine.generation,
		idle: engine.idle,
	};
}

/**
 * Drives the reveal on requestAnimationFrame. Arriving text joins a queue
 * that drains at `speed` tokens per second; each revealed token is logged
 * with the time its fade starts, and dropped from the log once it's at rest.
 */
function useStreamReveal({
	text,
	done,
	speed,
	granularity,
	reducedMotion,
}: {
	text: string;
	done: boolean;
	speed: number;
	granularity: StreamTextGranularity;
	reducedMotion: boolean;
}) {
	const engineRef = useRef<RevealEngine | null>(null);
	if (engineRef.current === null) {
		// Mounting with `done` shows finished text at once (e.g. chat history).
		const end = done ? text.length : 0;
		engineRef.current = {
			text,
			end,
			log: [],
			settled: end,
			generation: 0,
			idle: true,
			budget: 0,
			last: null,
			raf: 0,
		};
	}
	const [snapshot, setSnapshot] = useState<RevealSnapshot>(() =>
		snapshotOf(engineRef.current as RevealEngine),
	);

	const optionsRef = useRef({ done, speed, granularity, reducedMotion });
	useLayoutEffect(() => {
		optionsRef.current = { done, speed, granularity, reducedMotion };
	});

	useLayoutEffect(() => {
		const engine = engineRef.current as RevealEngine;

		const tick = (now: number) => {
			engine.raf = 0;
			const options = optionsRef.current;
			const target = revealTarget(
				engine.text,
				options.done,
				options.granularity,
			);
			let changed = false;

			if (engine.end < target) {
				const unlimited = !Number.isFinite(options.speed) || options.speed <= 0;
				// The first token after a pause lands at once; then the clock paces it.
				if (engine.last === null) engine.budget = Math.max(engine.budget, 1);
				else {
					engine.budget +=
						(Math.min(now - engine.last, MAX_FRAME_MS) * options.speed) / 1000;
				}
				engine.last = now;
				let count = unlimited
					? Number.POSITIVE_INFINITY
					: Math.floor(engine.budget);
				if (!unlimited) engine.budget -= count;
				let step = 0;
				while (count > 0 && engine.end < target) {
					const next = nextBoundary(
						engine.text,
						engine.end,
						target,
						options.granularity,
					);
					if (!options.reducedMotion) {
						engine.log.push({
							start: engine.end,
							end: next,
							at: now + Math.min(step, MAX_STAGGER_STEPS) * TOKEN_STAGGER_MS,
						});
					}
					engine.end = next;
					step++;
					count--;
				}
				changed = step > 0;
			} else {
				engine.budget = 0;
				engine.last = null;
			}

			// Tokens at rest merge back into plain text nodes.
			const restBefore = now - TOKEN_FADE_MS - 34;
			while (engine.log.length > 0 && (engine.log[0]?.at ?? 0) < restBefore) {
				engine.log.shift();
				changed = true;
			}
			engine.settled = engine.log[0]?.start ?? engine.end;

			const idle = engine.end >= target;
			if (idle !== engine.idle) {
				engine.idle = idle;
				changed = true;
			}

			if (changed) setSnapshot(snapshotOf(engine));
			if (engine.end < target || engine.log.length > 0) {
				engine.raf = requestAnimationFrame(tick);
			}
		};

		// Text that no longer continues what's on screen replaces it.
		if (!text.startsWith(engine.text.slice(0, engine.end))) {
			engine.end = 0;
			engine.log = [];
			engine.settled = 0;
			engine.budget = 0;
			engine.last = null;
			engine.generation++;
		}
		engine.text = text;
		const target = revealTarget(text, done, granularity);
		engine.idle = engine.end >= target;
		setSnapshot(snapshotOf(engine));
		if (!engine.raf && (engine.end < target || engine.log.length > 0)) {
			engine.raf = requestAnimationFrame(tick);
		}
	}, [text, done, granularity]);

	useEffect(() => {
		const engine = engineRef.current as RevealEngine;
		return () => {
			if (engine.raf) cancelAnimationFrame(engine.raf);
			engine.raf = 0;
		};
	}, []);

	// Until the layout effect catches up, replaced text renders as empty
	// rather than as the old reveal applied to a different string.
	const continues = text.startsWith(snapshot.text.slice(0, snapshot.end));
	return {
		end: continues ? Math.min(snapshot.end, text.length) : 0,
		log: continues ? snapshot.log : [],
		settled: continues ? snapshot.settled : 0,
		generation: snapshot.generation,
		idle: continues ? snapshot.idle : false,
	};
}

/* -------------------------------------------------------------------------------------------------
 * Streaming-safe Markdown: inline
 * -----------------------------------------------------------------------------------------------*/

type InlineNode =
	| { type: "text"; value: string; start: number }
	| { type: "code"; value: string; start: number }
	| { type: "strong" | "em" | "del"; children: InlineNode[] }
	| { type: "link"; href: string | null; children: InlineNode[] };

const ESCAPABLE = /[!-/:-@[-`{-~]/;
const WORD_CHAR = /[\p{L}\p{N}]/u;
const SAFE_SCHEME = /^(https?|mailto|tel):/i;
const ANY_SCHEME = /^[a-z][a-z\d+.-]*:/i;

function runLength(source: string, index: number, char: string) {
	let length = 0;
	while (source[index + length] === char) length++;
	return length;
}

/** Index of a backtick run of exactly `run` length at or after `from`, or -1. */
function findCodeClose(source: string, from: number, run: number) {
	let index = from;
	while (index < source.length) {
		if (source[index] === "`") {
			const length = runLength(source, index, "`");
			if (length === run) return index;
			index += length;
		} else index++;
	}
	return -1;
}

/** Index of the delimiter run closing `marker`, skipping escapes and code spans. */
function findDelimiterClose(source: string, from: number, marker: string) {
	const char = marker[0] ?? "";
	let index = from;
	while (index < source.length) {
		const current = source[index];
		if (current === "\\") {
			index += 2;
			continue;
		}
		if (current === "`") {
			const run = runLength(source, index, "`");
			const close = findCodeClose(source, index + run, run);
			index = close >= 0 ? close + run : index + run;
			continue;
		}
		if (current === char) {
			const run = runLength(source, index, char);
			const before = source[index - 1] ?? "";
			const after = source[index + run] ?? "";
			if (
				run === marker.length &&
				index > from &&
				!WHITESPACE.test(before) &&
				!(char === "_" && WORD_CHAR.test(after))
			) {
				return index;
			}
			index += run;
			continue;
		}
		index++;
	}
	return -1;
}

/** Index of the `]` matching the `[` before `from`, or -1. */
function findBracketClose(source: string, from: number) {
	let depth = 0;
	for (let index = from; index < source.length; index++) {
		const current = source[index];
		if (current === "\\") index++;
		else if (current === "[") depth++;
		else if (current === "]") {
			if (depth === 0) return index;
			depth--;
		}
	}
	return -1;
}

/** Index of the `)` closing a link destination, allowing balanced parentheses inside. */
function findParenClose(source: string, from: number) {
	let depth = 0;
	for (let index = from; index < source.length; index++) {
		const current = source[index];
		if (current === "\\") index++;
		else if (current === "(") depth++;
		else if (current === ")") {
			if (depth === 0) return index;
			depth--;
		}
	}
	return -1;
}

/**
 * Drops ASCII control characters and DEL. Browsers' URL parser strips leading
 * C0 controls and removes tabs/newlines anywhere, so `\u0001javascript:` or
 * `java\tscript:` would still run as `javascript:` if left in.
 */
function stripControls(value: string) {
	let result = "";
	for (const char of value) {
		const code = char.charCodeAt(0);
		if (code > 0x20 && code !== 0x7f) result += char;
	}
	return result;
}

function safeHref(raw: string) {
	const token = raw.trim().split(/\s+/)[0] ?? "";
	// Normalise exactly like the browser will before checking the scheme,
	// including `<javascript:…>` autolink-style brackets.
	const href = stripControls(token).replace(/^<|>$/g, "");
	if (!href) return null;
	if (ANY_SCHEME.test(href) && !SAFE_SCHEME.test(href)) return null;
	return href;
}

function wrapEmphasis(
	char: string,
	length: number,
	children: InlineNode[],
): InlineNode {
	if (char === "~") return { type: "del", children };
	if (length === 1) return { type: "em", children };
	if (length === 2) return { type: "strong", children };
	return { type: "strong", children: [{ type: "em", children }] };
}

/**
 * Parses inline Markdown. `offset` is the source position of `source[0]`, so
 * every text node knows where it sits in the full stream. When `open`, the
 * source ends at the streaming frontier: unclosed syntax renders as though it
 * were closed and markers waiting on their content stay hidden.
 */
function parseInline(
	source: string,
	offset: number,
	open: boolean,
): InlineNode[] {
	const nodes: InlineNode[] = [];
	let textStart = -1;
	let textEnd = -1;

	const flush = () => {
		if (textStart >= 0 && textEnd > textStart) {
			nodes.push({
				type: "text",
				// Soft line breaks read as spaces; same length, so offsets hold.
				value: source.slice(textStart, textEnd).replace(/[\r\n]/g, " "),
				start: offset + textStart,
			});
		}
		textStart = -1;
		textEnd = -1;
	};
	const take = (from: number, to: number) => {
		if (textStart >= 0 && textEnd === from) {
			textEnd = to;
			return;
		}
		flush();
		textStart = from;
		textEnd = to;
	};

	let index = 0;
	while (index < source.length) {
		const char = source[index] ?? "";

		if (char === "\\") {
			const next = source[index + 1];
			if (next === undefined) {
				if (!open) take(index, index + 1);
				index++;
			} else if (ESCAPABLE.test(next)) {
				take(index + 1, index + 2);
				index += 2;
			} else {
				take(index, index + 1);
				index++;
			}
			continue;
		}

		if (char === "`") {
			const run = runLength(source, index, "`");
			const close = findCodeClose(source, index + run, run);
			if (close >= 0) {
				flush();
				nodes.push({
					type: "code",
					value: source.slice(index + run, close),
					start: offset + index + run,
				});
				index = close + run;
			} else if (open) {
				flush();
				const value = source.slice(index + run);
				if (value) {
					nodes.push({ type: "code", value, start: offset + index + run });
				}
				index = source.length;
			} else {
				take(index, index + run);
				index += run;
			}
			continue;
		}

		if (char === "*" || char === "_" || char === "~") {
			const run = runLength(source, index, char);
			const length = char === "~" ? 2 : Math.min(run, 3);
			const after = source[index + length];
			const intraword = char === "_" && WORD_CHAR.test(source[index - 1] ?? "");
			if (after === undefined && open && (char !== "~" || run <= 2)) {
				// A marker at the frontier: wait for what it wraps.
				index = source.length;
				continue;
			}
			if (
				(char === "~" && run !== 2) ||
				intraword ||
				after === undefined ||
				WHITESPACE.test(after)
			) {
				take(index, index + run);
				index += run;
				continue;
			}
			const marker = char.repeat(length);
			const close = findDelimiterClose(source, index + length, marker);
			if (close >= 0) {
				flush();
				nodes.push(
					wrapEmphasis(
						char,
						length,
						parseInline(
							source.slice(index + length, close),
							offset + index + length,
							false,
						),
					),
				);
				index = close + length;
			} else if (open) {
				flush();
				nodes.push(
					wrapEmphasis(
						char,
						length,
						parseInline(
							source.slice(index + length),
							offset + index + length,
							true,
						),
					),
				);
				index = source.length;
			} else {
				take(index, index + run);
				index += run;
			}
			continue;
		}

		if (char === "[") {
			const close = findBracketClose(source, index + 1);
			const labelStart = index + 1;
			if (close < 0) {
				if (open) {
					// Probably a link label still arriving: show the words, hide the bracket.
					flush();
					nodes.push(
						...parseInline(source.slice(labelStart), offset + labelStart, true),
					);
					index = source.length;
				} else {
					take(index, index + 1);
					index++;
				}
				continue;
			}
			const label = () =>
				parseInline(
					source.slice(labelStart, close),
					offset + labelStart,
					false,
				);
			const next = source[close + 1];
			if (next === undefined && open) {
				flush();
				nodes.push(...label());
				index = source.length;
				continue;
			}
			if (next === "(") {
				const paren = findParenClose(source, close + 2);
				if (paren >= 0) {
					flush();
					nodes.push({
						type: "link",
						href: safeHref(source.slice(close + 2, paren)),
						children: label(),
					});
					index = paren + 1;
					continue;
				}
				if (open) {
					// The URL is still arriving: style it as a link, wire it up when it lands.
					flush();
					nodes.push({ type: "link", href: null, children: label() });
					index = source.length;
					continue;
				}
			}
			take(index, index + 1);
			index++;
			continue;
		}

		take(index, index + 1);
		index++;
	}

	flush();
	return nodes;
}

/* -------------------------------------------------------------------------------------------------
 * Streaming-safe Markdown: blocks
 * -----------------------------------------------------------------------------------------------*/

type TableAlign = "left" | "center" | "right" | undefined;

interface ListNode {
	type: "list";
	key: string;
	ordered: boolean;
	startNumber: number;
	items: ListItemNode[];
}

interface ListItemNode {
	key: string;
	children: InlineNode[];
	lists: ListNode[];
}

type BlockNode =
	| { type: "paragraph"; key: string; children: InlineNode[] }
	| {
			type: "heading";
			key: string;
			level: 1 | 2 | 3 | 4 | 5 | 6;
			children: InlineNode[];
	  }
	| { type: "code"; key: string; lang: string; value: string; start: number }
	| ListNode
	| { type: "blockquote"; key: string; paragraphs: InlineNode[][] }
	| {
			type: "table";
			key: string;
			align: TableAlign[];
			header: InlineNode[][];
			rows: InlineNode[][][];
	  }
	| { type: "rule"; key: string };

interface Line {
	text: string;
	start: number;
	end: number;
}

const FENCE_OPEN = /^ {0,3}(`{3,}|~{3,})[ \t]*([^`\s]*)/;
const HEADING = /^ {0,3}(#{1,6})[ \t]+(.*)$/;
const RULE = /^ {0,3}([-*_])(?:[ \t]*\1){2,}[ \t]*$/;
const LIST_ITEM = /^([ \t]*)([-*+]|\d{1,9}[.)])[ \t]+(.*)$/;
const BLOCKQUOTE = /^ {0,3}>[ \t]?(.*)$/;
const TABLE_ROW = /^ {0,3}\|/;
const TABLE_SEPARATOR =
	/^ {0,3}\|?[ \t]*:?-+:?[ \t]*(\|[ \t]*:?-+:?[ \t]*)*\|?[ \t]*$/;
const TABLE_SEPARATOR_PARTIAL = /^ {0,3}[|:\- \t]*$/;
/** A frontier line that is only syntax so far: hidden until its content arrives. */
const PENDING_SYNTAX =
	/^(?:#{1,6}|[-*+]|\d{1,9}[.)]|>|`{1,2}|~{1,2}|[-*_]{2,}|[|:\s-]+)$/;

function splitLines(source: string) {
	const lines: Line[] = [];
	let start = 0;
	while (start <= source.length) {
		const newline = source.indexOf("\n", start);
		const end = newline < 0 ? source.length : newline;
		const raw = source.slice(start, end);
		const text = raw.endsWith("\r") ? raw.slice(0, -1) : raw;
		lines.push({ text, start, end: start + text.length });
		if (newline < 0) break;
		start = newline + 1;
	}
	return lines;
}

function isBlank(text: string) {
	return text.trim() === "";
}

/** Splits a table row into trimmed cells, each with its source offset. */
function splitCells(line: Line) {
	const cells: { text: string; start: number }[] = [];
	const { text } = line;
	let index = 0;
	while (index < text.length && (text[index] === " " || text[index] === "\t"))
		index++;
	if (text[index] === "|") index++;
	let cellStart = index;
	const push = (end: number) => {
		let from = cellStart;
		let to = end;
		while (from < to && WHITESPACE.test(text[from] ?? "")) from++;
		while (to > from && WHITESPACE.test(text[to - 1] ?? "")) to--;
		cells.push({ text: text.slice(from, to), start: line.start + from });
	};
	for (; index < text.length; index++) {
		if (text[index] === "\\") index++;
		else if (text[index] === "|") {
			push(index);
			cellStart = index + 1;
		}
	}
	if (!isBlank(text.slice(cellStart))) push(text.length);
	return cells;
}

function parseAlign(line: Line | undefined): TableAlign[] {
	if (!line) return [];
	return splitCells(line).map(({ text }) => {
		const left = text.startsWith(":");
		const right = text.endsWith(":") && text.length > 1;
		if (left && right) return "center";
		if (right) return "right";
		if (left) return "left";
		return undefined;
	});
}

/** Inline content spread over several lines, joined by spaces at the newline offsets. */
function inlineFromLines(
	lines: { text: string; start: number }[],
	isOpen: (end: number) => boolean,
) {
	const nodes: InlineNode[] = [];
	lines.forEach((line, index) => {
		if (index > 0) {
			nodes.push({ type: "text", value: " ", start: line.start - 1 });
		}
		nodes.push(
			...parseInline(
				line.text,
				line.start,
				isOpen(line.start + line.text.length),
			),
		);
	});
	return nodes;
}

interface ListEntry {
	indent: number;
	ordered: boolean;
	number: number;
	lines: { text: string; start: number }[];
	key: string;
}

function buildList(
	entries: ListEntry[],
	from: number,
	isOpen: (end: number) => boolean,
): { list: ListNode; next: number } {
	const first = entries[from] as ListEntry;
	const indent = first.indent;
	const list: ListNode = {
		type: "list",
		key: `list-${first.key}`,
		ordered: first.ordered,
		startNumber: first.number,
		items: [],
	};
	let index = from;
	while (index < entries.length) {
		const entry = entries[index] as ListEntry;
		if (entry.indent < indent) break;
		const previous = list.items.at(-1);
		if (entry.indent > indent && previous) {
			const nested = buildList(entries, index, isOpen);
			previous.lists.push(nested.list);
			index = nested.next;
			continue;
		}
		list.items.push({
			key: entry.key,
			children: inlineFromLines(entry.lines, isOpen),
			lists: [],
		});
		index++;
	}
	return { list, next: index };
}

/**
 * Parses Markdown blocks from text that may stop anywhere. Unclosed code
 * fences render as code, a table renders from its header row, and a last
 * line that is only syntax so far (`-`, `##`, `|--`) waits for its content.
 */
function parseBlocks(source: string, complete: boolean): BlockNode[] {
	const lines = splitLines(source);
	const last = lines.length - 1;
	const isFrontier = (index: number) => !complete && index === last;
	const isOpen = (end: number) => !complete && end >= source.length;
	const blocks: BlockNode[] = [];

	const startsBlock = (index: number) => {
		const text = lines[index]?.text ?? "";
		return (
			FENCE_OPEN.test(text) ||
			HEADING.test(text) ||
			RULE.test(text) ||
			LIST_ITEM.test(text) ||
			BLOCKQUOTE.test(text) ||
			TABLE_ROW.test(text) ||
			(isFrontier(index) && PENDING_SYNTAX.test(text.trim()))
		);
	};

	let index = 0;
	while (index < lines.length) {
		const line = lines[index] as Line;
		const { text } = line;

		if (isBlank(text)) {
			index++;
			continue;
		}

		const fence = FENCE_OPEN.exec(text);
		if (fence) {
			const marker = fence[1] ?? "```";
			const fenceChar = marker[0] ?? "`";
			const content: Line[] = [];
			let next = index + 1;
			while (next < lines.length) {
				const candidate = (lines[next] as Line).text.trim();
				const isClose =
					candidate.length >= marker.length &&
					runLength(candidate, 0, fenceChar) === candidate.length;
				if (isClose) {
					next++;
					break;
				}
				// A closing fence still arriving.
				if (
					isFrontier(next) &&
					candidate.length > 0 &&
					runLength(candidate, 0, fenceChar) === candidate.length
				) {
					next++;
					break;
				}
				content.push(lines[next] as Line);
				next++;
			}
			const firstContent = content[0];
			const lastContent = content.at(-1);
			blocks.push({
				type: "code",
				key: `code-${line.start}`,
				lang: fence[2] ?? "",
				value:
					firstContent && lastContent
						? source.slice(firstContent.start, lastContent.end)
						: "",
				start: firstContent?.start ?? line.end,
			});
			index = next;
			continue;
		}

		if (isFrontier(index) && PENDING_SYNTAX.test(text.trim())) {
			index++;
			continue;
		}

		const heading = HEADING.exec(text);
		if (heading) {
			const content = heading[2] ?? "";
			const contentStart = line.start + text.length - content.length;
			blocks.push({
				type: "heading",
				key: `heading-${line.start}`,
				level: (heading[1]?.length ?? 1) as 1 | 2 | 3 | 4 | 5 | 6,
				children: parseInline(
					content.replace(/[ \t]+#+[ \t]*$/, ""),
					contentStart,
					isOpen(line.end),
				),
			});
			index++;
			continue;
		}

		if (RULE.test(text) && !LIST_ITEM.test(text)) {
			blocks.push({ type: "rule", key: `rule-${line.start}` });
			index++;
			continue;
		}

		if (TABLE_ROW.test(text)) {
			const separator = lines[index + 1];
			const isTable = separator
				? TABLE_SEPARATOR.test(separator.text) ||
					(isFrontier(index + 1) &&
						TABLE_SEPARATOR_PARTIAL.test(separator.text))
				: !complete;
			if (isTable) {
				const headerCells = splitCells(line);
				const columns = Math.max(headerCells.length, 1);
				const toCells = (row: Line) => {
					const cells = splitCells(row).slice(0, columns);
					return Array.from({ length: columns }, (_, column) => {
						const cell = cells[column];
						return cell
							? parseInline(
									cell.text,
									cell.start,
									isOpen(cell.start + cell.text.length),
								)
							: [];
					});
				};
				const rows: InlineNode[][][] = [];
				let next = index + 2;
				while (next < lines.length) {
					const row = lines[next] as Line;
					if (isBlank(row.text) || !row.text.includes("|")) break;
					if (isFrontier(next) && TABLE_SEPARATOR_PARTIAL.test(row.text)) {
						next++;
						break;
					}
					rows.push(toCells(row));
					next++;
				}
				blocks.push({
					type: "table",
					key: `table-${line.start}`,
					align: parseAlign(separator),
					header: toCells(line),
					rows,
				});
				index = next;
				continue;
			}
		}

		if (LIST_ITEM.test(text)) {
			const entries: ListEntry[] = [];
			let next = index;
			while (next < lines.length) {
				const current = lines[next] as Line;
				const item = LIST_ITEM.exec(current.text);
				if (item) {
					const marker = item[2] ?? "-";
					const content = item[3] ?? "";
					entries.push({
						indent: (item[1] ?? "").replace(/\t/g, "    ").length,
						ordered: /\d/.test(marker),
						number: Number.parseInt(marker, 10) || 1,
						lines: [
							{
								text: content,
								start: current.start + current.text.length - content.length,
							},
						],
						key: String(current.start),
					});
					next++;
					continue;
				}
				if (isBlank(current.text)) {
					// A blank line inside a loose list keeps the list going.
					let ahead = next + 1;
					while (ahead < lines.length && isBlank((lines[ahead] as Line).text))
						ahead++;
					if (
						ahead < lines.length &&
						LIST_ITEM.test((lines[ahead] as Line).text)
					) {
						next = ahead;
						continue;
					}
					break;
				}
				if (isFrontier(next) && PENDING_SYNTAX.test(current.text.trim())) {
					next++;
					continue;
				}
				const lastEntry = entries.at(-1);
				if (
					lastEntry &&
					/^[ \t]{2,}\S/.test(current.text) &&
					!startsBlock(next)
				) {
					const trimmed = current.text.trimStart();
					lastEntry.lines.push({
						text: trimmed,
						start: current.start + current.text.length - trimmed.length,
					});
					next++;
					continue;
				}
				break;
			}
			const minIndent = Math.min(...entries.map((entry) => entry.indent));
			for (const entry of entries) entry.indent -= minIndent;
			let from = 0;
			while (from < entries.length) {
				const built = buildList(entries, from, isOpen);
				blocks.push(built.list);
				from = built.next;
			}
			index = next;
			continue;
		}

		const quote = BLOCKQUOTE.exec(text);
		if (quote) {
			const paragraphs: { text: string; start: number }[][] = [[]];
			let next = index;
			while (next < lines.length) {
				const current = lines[next] as Line;
				const match = BLOCKQUOTE.exec(current.text);
				if (!match) break;
				const content = match[1] ?? "";
				if (isBlank(content)) paragraphs.push([]);
				else if (!(isFrontier(next) && PENDING_SYNTAX.test(content.trim()))) {
					paragraphs.at(-1)?.push({
						text: content,
						start: current.start + current.text.length - content.length,
					});
				}
				next++;
			}
			blocks.push({
				type: "blockquote",
				key: `quote-${line.start}`,
				paragraphs: paragraphs
					.filter((group) => group.length > 0)
					.map((group) => inlineFromLines(group, isOpen)),
			});
			index = next;
			continue;
		}

		// Paragraph: runs until a blank line or the start of another block.
		let next = index + 1;
		while (
			next < lines.length &&
			!isBlank((lines[next] as Line).text) &&
			!startsBlock(next)
		) {
			next++;
		}
		const lastLine = lines[next - 1] as Line;
		blocks.push({
			type: "paragraph",
			key: `paragraph-${line.start}`,
			children: parseInline(
				source.slice(line.start, lastLine.end),
				line.start,
				isOpen(lastLine.end),
			),
		});
		index = next;
	}

	return blocks;
}

/* -------------------------------------------------------------------------------------------------
 * Rendering
 * -----------------------------------------------------------------------------------------------*/

interface RenderContext {
	log: RevealEntry[];
	settled: number;
}

/**
 * One newly revealed token. It fades in from `at` exactly once, when it
 * mounts; if the Markdown around it is rebuilt mid-fade (a paragraph turning
 * into a table), the remounted token resumes from where its fade had got to.
 */
const Token = memo(function Token({
	at,
	children,
}: {
	at: number;
	children: string;
}) {
	const ref = useRef<HTMLSpanElement>(null);
	useLayoutEffect(() => {
		const element = ref.current;
		if (!element || typeof element.animate !== "function") return;
		const delay = at - performance.now();
		if (delay <= -TOKEN_FADE_MS) return;
		// `top` on a relative inline box drifts the glyphs without breaking text wrapping.
		const animation = element.animate(
			[
				{ opacity: 0, top: `${TOKEN_DRIFT_PX}px` },
				{ opacity: 1, top: "0px" },
			],
			{ duration: TOKEN_FADE_MS, delay, easing: EASE_OUT, fill: "backwards" },
		);
		return () => animation.cancel();
	}, [at]);
	return (
		<span ref={ref} data-slot="stream-text-token" className="relative">
			{children}
		</span>
	);
});

/** Text at rest renders as plain strings; only tokens still fading get a span. */
function renderText(value: string, start: number, context: RenderContext) {
	const end = start + value.length;
	if (end <= context.settled || context.log.length === 0) return value;
	const parts: ReactNode[] = [];
	let cursor = start;
	if (start < context.settled) {
		parts.push(
			<Fragment key={`s${start}`}>
				{value.slice(0, context.settled - start)}
			</Fragment>,
		);
		cursor = context.settled;
	}
	for (const entry of context.log) {
		if (entry.end <= cursor) continue;
		if (entry.start >= end) break;
		const from = Math.max(entry.start, cursor);
		const to = Math.min(entry.end, end);
		if (from > cursor) {
			parts.push(
				<Fragment key={`s${cursor}`}>
					{value.slice(cursor - start, from - start)}
				</Fragment>,
			);
		}
		parts.push(
			<Token key={`t${from}`} at={entry.at}>
				{value.slice(from - start, to - start)}
			</Token>,
		);
		cursor = to;
	}
	if (cursor < end) {
		parts.push(
			<Fragment key={`s${cursor}`}>{value.slice(cursor - start)}</Fragment>,
		);
	}
	return parts;
}

function renderInline(
	nodes: InlineNode[],
	context: RenderContext,
	tail?: ReactNode,
): ReactNode {
	const rendered = nodes.map((node, index) => {
		switch (node.type) {
			case "text":
				return (
					<Fragment key={`x${node.start}`}>
						{renderText(node.value, node.start, context)}
					</Fragment>
				);
			case "code":
				return (
					<code
						key={`c${node.start}`}
						data-slot="stream-text-inline-code"
						className="rounded-[0.3rem] bg-muted px-[0.3em] py-[0.1em] font-mono text-[0.86em] text-foreground"
					>
						{renderText(node.value, node.start, context)}
					</code>
				);
			case "strong":
				return (
					<strong key={index} className="font-semibold text-foreground">
						{renderInline(node.children, context)}
					</strong>
				);
			case "em":
				return <em key={index}>{renderInline(node.children, context)}</em>;
			case "del":
				return (
					<del key={index} className="text-muted-foreground">
						{renderInline(node.children, context)}
					</del>
				);
			case "link": {
				const className =
					"font-medium text-foreground underline decoration-foreground/30 underline-offset-[3px] transition-[text-decoration-color] duration-150 hover:decoration-foreground/80";
				if (!node.href) {
					return (
						<span key={index} className={className}>
							{renderInline(node.children, context)}
						</span>
					);
				}
				const external = /^https?:/i.test(node.href);
				return (
					<a
						key={index}
						href={node.href}
						className={cn(
							className,
							"rounded-sm outline-none focus-visible:ring-2 focus-visible:ring-ring/50",
						)}
						{...(external
							? { target: "_blank", rel: "noopener noreferrer" }
							: {})}
					>
						{renderInline(node.children, context)}
					</a>
				);
			}
			default:
				return null;
		}
	});
	return (
		<>
			{rendered}
			{tail}
		</>
	);
}

const HEADING_CLASSES = {
	1: "text-[1.45em] leading-tight tracking-[-0.02em]",
	2: "text-[1.25em] leading-snug tracking-[-0.015em]",
	3: "text-[1.1em] leading-snug tracking-[-0.01em]",
	4: "text-[1em]",
	5: "text-[0.95em]",
	6: "text-[0.9em] text-muted-foreground",
} as const;

function renderList(
	list: ListNode,
	context: RenderContext,
	tail: ReactNode,
): ReactNode {
	const Tag = list.ordered ? "ol" : "ul";
	return (
		<Tag
			key={list.key}
			data-slot="stream-text-list"
			start={
				list.ordered && list.startNumber !== 1 ? list.startNumber : undefined
			}
			className={cn(
				"flex flex-col gap-1 pl-[1.35em] marker:text-muted-foreground",
				list.ordered ? "list-decimal marker:tabular-nums" : "list-disc",
			)}
		>
			{list.items.map((item, index) => {
				const isLast = index === list.items.length - 1;
				const itemTail = isLast && item.lists.length === 0 ? tail : null;
				return (
					<li key={item.key} className="pl-[0.2em]">
						{renderInline(item.children, context, itemTail)}
						{item.lists.length > 0 ? (
							<div className="mt-1">
								{item.lists.map((nested, nestedIndex) =>
									renderList(
										nested,
										context,
										isLast && nestedIndex === item.lists.length - 1
											? tail
											: null,
									),
								)}
							</div>
						) : null}
					</li>
				);
			})}
		</Tag>
	);
}

function renderBlock(
	block: BlockNode,
	context: RenderContext,
	tail: ReactNode,
): ReactNode {
	switch (block.type) {
		case "paragraph":
			return (
				<p key={block.key} data-slot="stream-text-paragraph">
					{renderInline(block.children, context, tail)}
				</p>
			);
		case "heading": {
			const Tag = `h${block.level}` as const;
			return (
				<Tag
					key={block.key}
					data-slot="stream-text-heading"
					className={cn(
						"font-semibold text-foreground",
						HEADING_CLASSES[block.level],
					)}
				>
					{renderInline(block.children, context, tail)}
				</Tag>
			);
		}
		case "code":
			return (
				<figure
					key={block.key}
					data-slot="stream-text-code-block"
					className="overflow-hidden rounded-xl border border-border/70 bg-muted/40 dark:bg-muted/30"
				>
					<figcaption className="flex h-8 items-center border-border/60 border-b px-3 font-mono text-[11px] text-muted-foreground">
						{block.lang || "code"}
					</figcaption>
					<pre className="overflow-x-auto px-3.5 py-3 font-mono text-[0.86em] text-foreground leading-[1.65]">
						<code>
							{renderText(block.value, block.start, context)}
							{tail}
						</code>
					</pre>
				</figure>
			);
		case "list":
			return renderList(block, context, tail);
		case "blockquote":
			return (
				<blockquote
					key={block.key}
					data-slot="stream-text-blockquote"
					className="flex flex-col gap-2 border-border border-l-2 pl-3.5 text-muted-foreground"
				>
					{block.paragraphs.map((paragraph, index) => (
						<p key={index}>
							{renderInline(
								paragraph,
								context,
								index === block.paragraphs.length - 1 ? tail : null,
							)}
						</p>
					))}
				</blockquote>
			);
		case "table": {
			const lastRow = block.rows.length - 1;
			const cellClass = (column: number) =>
				cn(
					"px-3 py-2 align-top",
					block.align[column] === "center" && "text-center",
					block.align[column] === "right" && "text-right tabular-nums",
				);
			return (
				<div
					key={block.key}
					data-slot="stream-text-table"
					className="overflow-x-auto rounded-xl border border-border/70"
				>
					{/* Fixed layout: columns don't resize as cells fill in, so rows never reflow. */}
					<table className="w-full table-fixed border-collapse text-left text-[0.93em]">
						<thead className="bg-muted/50">
							<tr>
								{block.header.map((cell, column) => (
									<th
										key={column}
										scope="col"
										className={cn(
											cellClass(column),
											"font-medium text-foreground",
										)}
									>
										{renderInline(
											cell,
											context,
											lastRow < 0 && column === block.header.length - 1
												? tail
												: null,
										)}
									</th>
								))}
							</tr>
						</thead>
						{block.rows.length > 0 ? (
							<tbody>
								{block.rows.map((row, rowIndex) => (
									<tr key={rowIndex} className="border-border/60 border-t">
										{row.map((cell, column) => (
											<td key={column} className={cellClass(column)}>
												{renderInline(
													cell,
													context,
													rowIndex === lastRow &&
														column === lastCellWithContent(row)
														? tail
														: null,
												)}
											</td>
										))}
									</tr>
								))}
							</tbody>
						) : null}
					</table>
				</div>
			);
		}
		case "rule":
			return (
				<hr
					key={block.key}
					data-slot="stream-text-rule"
					className="my-1 border-border"
				/>
			);
		default:
			return null;
	}
}

function lastCellWithContent(row: InlineNode[][]) {
	for (let column = row.length - 1; column >= 0; column--) {
		if ((row[column]?.length ?? 0) > 0) return column;
	}
	return 0;
}

/* -------------------------------------------------------------------------------------------------
 * Caret
 * -----------------------------------------------------------------------------------------------*/

/**
 * A thin bar after the last token. It is an empty inline box with the bar
 * positioned inside it, so it never takes width or wraps on its own.
 */
function Caret({ blinking }: { blinking: boolean }) {
	const ref = useRef<HTMLSpanElement>(null);
	useEffect(() => {
		const element = ref.current;
		if (!blinking || !element || typeof element.animate !== "function") return;
		const animation = element.animate(
			[
				{ opacity: 1 },
				{ opacity: 1, offset: 0.5 },
				{ opacity: 0, offset: 0.5 },
				{ opacity: 0 },
			],
			{
				duration: CARET_BLINK_MS,
				delay: CARET_REST_MS,
				iterations: Number.POSITIVE_INFINITY,
			},
		);
		return () => animation.cancel();
	}, [blinking]);
	return (
		<span aria-hidden="true" data-slot="stream-text-caret" className="relative">
			{"\u2060"}
			<span
				ref={ref}
				className="pointer-events-none absolute top-1/2 left-[2px] h-[1.15em] w-[2px] -translate-y-1/2 rounded-full bg-current opacity-80"
			/>
		</span>
	);
}

/* -------------------------------------------------------------------------------------------------
 * StreamText
 * -----------------------------------------------------------------------------------------------*/

/**
 * Streaming text for AI output. Arriving text queues and reveals token by
 * token at a steady rate, each token fading up into place, while Markdown is
 * parsed safely mid-stream: half-built lists, tables and unclosed code fences
 * render as their final shape, so nothing jumps when the closing syntax lands.
 */
function StreamText({
	text,
	done = false,
	speed = 60,
	granularity = "word",
	cursor = false,
	markdown = true,
	minHeight,
	onComplete,
	className,
	style,
	...props
}: StreamTextProps) {
	const reducedMotion = usePrefersReducedMotion();
	const reveal = useStreamReveal({
		text,
		done,
		speed,
		granularity,
		reducedMotion,
	});

	const visible = text.slice(0, reveal.end);
	const complete = done && reveal.end >= text.length;

	const blocks = useMemo(
		() => (markdown ? parseBlocks(visible, complete) : null),
		[markdown, visible, complete],
	);

	const onCompleteRef = useRef(onComplete);
	useLayoutEffect(() => {
		onCompleteRef.current = onComplete;
	});
	const wasCompleteRef = useRef(complete);
	useEffect(() => {
		if (complete && !wasCompleteRef.current) onCompleteRef.current?.();
		wasCompleteRef.current = complete;
	}, [complete]);

	const context: RenderContext = {
		log: reducedMotion ? [] : reveal.log,
		settled: reducedMotion ? reveal.end : reveal.settled,
	};
	const tail =
		cursor && !complete ? (
			<Caret key="caret" blinking={reveal.idle && !reducedMotion} />
		) : null;

	let content: ReactNode;
	if (blocks) {
		content =
			blocks.length > 0 ? (
				blocks.map((block, index) =>
					renderBlock(
						block,
						context,
						index === blocks.length - 1 ? tail : null,
					),
				)
			) : tail ? (
				<p>{tail}</p>
			) : null;
	} else {
		content = (
			<p className="whitespace-pre-wrap">
				{renderText(visible, 0, context)}
				{tail}
			</p>
		);
	}

	return (
		<div
			data-slot="stream-text"
			data-state={complete ? "done" : "streaming"}
			aria-live="polite"
			aria-atomic="true"
			aria-busy={!complete}
			className={cn(
				"text-foreground text-sm leading-relaxed [overflow-wrap:anywhere]",
				className,
			)}
			style={minHeight === undefined ? style : { minHeight, ...style }}
			{...props}
		>
			<div key={reveal.generation} className="flex flex-col gap-3">
				{content}
			</div>
		</div>
	);
}

export { StreamText };
