"use client";

import { CheckIcon, CopyIcon, PauseIcon, PlayIcon } from "lucide-react";
import {
	cubicBezier,
	useReducedMotion,
	useReducedMotionConfig,
} from "motion/react";
import {
	type ComponentProps,
	createContext,
	type ReactNode,
	type Ref,
	useCallback,
	useContext,
	useEffect,
	useImperativeHandle,
	useLayoutEffect,
	useRef,
	useState,
} from "react";

import { cn } from "@/lib/utils";

// ── Tokens ──────────────────────────────────────────────────────────────

export type CodeMorphLanguage = "ts" | "tsx" | "css" | "bash";

type TokenKind =
	| "plain"
	| "keyword"
	| "string"
	| "number"
	| "comment"
	| "function"
	| "type"
	| "tag"
	| "attr"
	| "property"
	| "variable"
	| "punctuation";

/**
 * Token colours are CSS variables on the root, so a theme can override any
 * of them (`[--code-morph-keyword:theme(colors.pink.600)]`).
 */
const TOKEN_COLOR: Record<TokenKind, string> = {
	plain: "var(--code-morph-plain)",
	keyword: "var(--code-morph-keyword)",
	string: "var(--code-morph-string)",
	number: "var(--code-morph-number)",
	comment: "var(--code-morph-comment)",
	function: "var(--code-morph-function)",
	type: "var(--code-morph-type)",
	tag: "var(--code-morph-tag)",
	attr: "var(--code-morph-attr)",
	property: "var(--code-morph-property)",
	variable: "var(--code-morph-variable)",
	punctuation: "var(--code-morph-punctuation)",
};

const PALETTE = cn(
	"[--code-morph-plain:var(--foreground)]",
	"[--code-morph-comment:color-mix(in_oklab,var(--muted-foreground)_85%,transparent)]",
	"[--code-morph-punctuation:color-mix(in_oklab,var(--foreground)_55%,transparent)]",
	"[--code-morph-keyword:oklch(0.5_0.22_300)] dark:[--code-morph-keyword:oklch(0.79_0.13_305)]",
	"[--code-morph-string:oklch(0.52_0.13_155)] dark:[--code-morph-string:oklch(0.82_0.13_160)]",
	"[--code-morph-number:oklch(0.58_0.16_50)] dark:[--code-morph-number:oklch(0.82_0.12_65)]",
	"[--code-morph-function:oklch(0.52_0.16_255)] dark:[--code-morph-function:oklch(0.79_0.11_240)]",
	"[--code-morph-type:oklch(0.55_0.13_80)] dark:[--code-morph-type:oklch(0.86_0.12_90)]",
	"[--code-morph-tag:oklch(0.55_0.19_15)] dark:[--code-morph-tag:oklch(0.77_0.14_15)]",
	"[--code-morph-attr:oklch(0.55_0.12_190)] dark:[--code-morph-attr:oklch(0.8_0.1_190)]",
	"[--code-morph-property:oklch(0.52_0.16_255)] dark:[--code-morph-property:oklch(0.79_0.11_240)]",
	"[--code-morph-variable:oklch(0.55_0.19_350)] dark:[--code-morph-variable:oklch(0.79_0.13_350)]",
);

const SCRIPT_KEYWORDS = new Set(
	"as async await break case catch class const continue debugger default delete do else enum export extends false finally for from function if implements import in instanceof interface keyof let new null of private protected public readonly return satisfies static super switch this throw true try type typeof undefined var void while with yield".split(
		" ",
	),
);
const BASH_KEYWORDS = new Set(
	"if then else elif fi for while until do done case esac in function select return export local readonly unset source alias".split(
		" ",
	),
);
const PUNCTUATION = /[{}()[\];,.:=<>+\-*/%!?&|^~@]/;
const IDENT_START = /[A-Za-z_$]/;
const IDENT = /[\w$]/;

function readWhile(code: string, from: number, pattern: RegExp) {
	let end = from;
	while (end < code.length && pattern.test(code[end])) end++;
	return end;
}

function readString(code: string, from: number) {
	const quote = code[from];
	let end = from + 1;
	while (end < code.length && code[end] !== quote) {
		if (code[end] === "\\") end++;
		else if (code[end] === "\n" && quote !== "`") break;
		end++;
	}
	return Math.min(end + 1, code.length);
}

function nextNonSpace(code: string, from: number) {
	let index = from;
	while (index < code.length && (code[index] === " " || code[index] === "\t"))
		index++;
	return code[index] ?? "";
}

type ScriptMode = { mode: "code" | "tag" | "children"; depth: number };

/** A small TS/TSX scanner: enough to colour snippets, not to parse them. */
function scanScript(code: string, jsx: boolean, kinds: TokenKind[]) {
	const stack: ScriptMode[] = [{ mode: "code", depth: 0 }];
	let previous = "";
	let index = 0;
	const mark = (from: number, to: number, kind: TokenKind) => {
		kinds.fill(kind, from, to);
	};
	while (index < code.length) {
		const top = stack[stack.length - 1];
		const char = code[index];
		const next = code[index + 1] ?? "";

		if (top.mode === "children") {
			if (char === "<") {
				const closing = next === "/";
				const nameStart = index + (closing ? 2 : 1);
				const nameEnd = readWhile(code, nameStart, /[\w.-]/);
				mark(index, nameStart, "punctuation");
				mark(nameStart, nameEnd, "tag");
				if (closing) {
					const end = code.indexOf(">", nameEnd);
					const stop = end === -1 ? code.length : end + 1;
					mark(nameEnd, stop, "punctuation");
					stack.pop();
					index = stop;
				} else {
					stack.push({ mode: "tag", depth: 0 });
					index = nameEnd;
				}
				continue;
			}
			if (char === "{") {
				mark(index, index + 1, "punctuation");
				stack.push({ mode: "code", depth: 0 });
				index++;
				continue;
			}
			index++;
			continue;
		}

		if (top.mode === "tag") {
			if (char === "/" && next === ">") {
				mark(index, index + 2, "punctuation");
				stack.pop();
				index += 2;
				previous = ">";
				continue;
			}
			if (char === ">") {
				mark(index, index + 1, "punctuation");
				stack.pop();
				stack.push({ mode: "children", depth: 0 });
				index++;
				continue;
			}
			if (char === '"' || char === "'") {
				const end = readString(code, index);
				mark(index, end, "string");
				index = end;
				continue;
			}
			if (char === "{") {
				mark(index, index + 1, "punctuation");
				stack.push({ mode: "code", depth: 0 });
				index++;
				continue;
			}
			if (IDENT_START.test(char)) {
				const end = readWhile(code, index, /[\w$-]/);
				mark(index, end, "attr");
				index = end;
				continue;
			}
			if (PUNCTUATION.test(char)) mark(index, index + 1, "punctuation");
			index++;
			continue;
		}

		// code
		if (char === "/" && next === "/") {
			const end = code.indexOf("\n", index);
			const stop = end === -1 ? code.length : end;
			mark(index, stop, "comment");
			index = stop;
			continue;
		}
		if (char === "/" && next === "*") {
			const end = code.indexOf("*/", index + 2);
			const stop = end === -1 ? code.length : end + 2;
			mark(index, stop, "comment");
			index = stop;
			continue;
		}
		if (char === '"' || char === "'" || char === "`") {
			const end = readString(code, index);
			mark(index, end, "string");
			index = end;
			previous = "a";
			continue;
		}
		if (/\d/.test(char) && !IDENT.test(code[index - 1] ?? "")) {
			const end = readWhile(code, index, /[\w.]/);
			mark(index, end, "number");
			index = end;
			previous = "a";
			continue;
		}
		if (IDENT_START.test(char)) {
			const end = readWhile(code, index, IDENT);
			const word = code.slice(index, end);
			const after = nextNonSpace(code, end);
			const kind: TokenKind = SCRIPT_KEYWORDS.has(word)
				? "keyword"
				: after === "(" || (after === "<" && /^use[A-Z]/.test(word))
					? "function"
					: /^[A-Z]/.test(word)
						? "type"
						: "plain";
			mark(index, end, kind);
			index = end;
			previous = kind === "keyword" && word === "return" ? "(" : "a";
			continue;
		}
		if (
			jsx &&
			char === "<" &&
			/[A-Za-z>]/.test(next) &&
			(previous === "" || /[(,=:?&|{[;>]/.test(previous))
		) {
			if (next === ">") {
				mark(index, index + 2, "punctuation");
				stack.push({ mode: "children", depth: 0 });
				index += 2;
				continue;
			}
			const nameEnd = readWhile(code, index + 1, /[\w.-]/);
			mark(index, index + 1, "punctuation");
			mark(index + 1, nameEnd, "tag");
			stack.push({ mode: "tag", depth: 0 });
			index = nameEnd;
			continue;
		}
		if (char === "{") top.depth++;
		if (char === "}") {
			if (top.depth === 0 && stack.length > 1) {
				mark(index, index + 1, "punctuation");
				stack.pop();
				index++;
				previous = "a";
				continue;
			}
			top.depth--;
		}
		if (PUNCTUATION.test(char)) {
			mark(index, index + 1, "punctuation");
			previous = char;
		} else if (!/\s/.test(char)) {
			previous = char;
		}
		index++;
	}
}

function scanCss(code: string, kinds: TokenKind[]) {
	let depth = 0;
	let expectProperty = false;
	let index = 0;
	while (index < code.length) {
		const char = code[index];
		const next = code[index + 1] ?? "";
		if (char === "/" && next === "*") {
			const end = code.indexOf("*/", index + 2);
			const stop = end === -1 ? code.length : end + 2;
			kinds.fill("comment", index, stop);
			index = stop;
			continue;
		}
		if (char === '"' || char === "'") {
			const end = readString(code, index);
			kinds.fill("string", index, end);
			index = end;
			continue;
		}
		if (char === "@") {
			const end = readWhile(code, index + 1, /[\w-]/);
			kinds.fill("keyword", index, end);
			index = end;
			continue;
		}
		if (char === "{" || char === "}" || char === ";") {
			kinds[index] = "punctuation";
			if (char === "{") depth++;
			if (char === "}") depth = Math.max(0, depth - 1);
			expectProperty = char !== "}" || depth > 0;
			index++;
			continue;
		}
		if (depth === 0) {
			// Selectors.
			if (/[\w.#:&*[\]>~+-]/.test(char)) {
				const end = readWhile(code, index, /[\w.#:&*[\]>~+()-]/);
				kinds.fill("tag", index, end);
				index = end;
				continue;
			}
			index++;
			continue;
		}
		if (char === "-" && next === "-") {
			const end = readWhile(code, index, /[\w-]/);
			kinds.fill("variable", index, end);
			index = end;
			continue;
		}
		if (char === "#" && /[\da-fA-F]/.test(next)) {
			const end = readWhile(code, index + 1, /[\da-fA-F]/);
			kinds.fill("number", index, end);
			index = end;
			continue;
		}
		if (/\d/.test(char) || (char === "." && /\d/.test(next))) {
			const end = readWhile(code, index, /[\d.a-z%]/);
			kinds.fill("number", index, end);
			index = end;
			continue;
		}
		if (/[A-Za-z_-]/.test(char)) {
			const end = readWhile(code, index, /[\w-]/);
			const after = code[end] ?? "";
			const kind: TokenKind = expectProperty
				? "property"
				: after === "("
					? "function"
					: "plain";
			kinds.fill(kind, index, end);
			index = end;
			continue;
		}
		if (char === ":") expectProperty = false;
		if (PUNCTUATION.test(char)) kinds[index] = "punctuation";
		index++;
	}
}

function scanBash(code: string, kinds: TokenKind[]) {
	let command = true;
	let index = 0;
	while (index < code.length) {
		const char = code[index];
		const previous = code[index - 1] ?? "\n";
		if (char === "\n") {
			command = true;
			index++;
			continue;
		}
		if (char === "#" && /\s/.test(previous)) {
			const end = code.indexOf("\n", index);
			const stop = end === -1 ? code.length : end;
			kinds.fill("comment", index, stop);
			index = stop;
			continue;
		}
		if (char === '"' || char === "'") {
			const end = readString(code, index);
			kinds.fill("string", index, end);
			index = end;
			command = false;
			continue;
		}
		if (char === "$") {
			const next = code[index + 1] ?? "";
			const end =
				next === "{"
					? code.indexOf("}", index) + 1 || code.length
					: next === "("
						? index + 2
						: readWhile(code, index + 1, /\w/);
			kinds.fill("variable", index, end);
			if (next === "(") command = true;
			index = Math.max(end, index + 1);
			continue;
		}
		if (char === "-" && /\s/.test(previous)) {
			const end = readWhile(code, index, /[\w-]/);
			kinds.fill("attr", index, end);
			index = end;
			continue;
		}
		if (/[|;&()]/.test(char)) {
			kinds[index] = "punctuation";
			command = char !== ")";
			index++;
			continue;
		}
		if (/\S/.test(char)) {
			const end = readWhile(code, index, /[^\s|;&()"'$=]/);
			const word = code.slice(index, end);
			if (code[end] === "=" && /^\w+$/.test(word)) {
				kinds.fill("variable", index, end);
				kinds[end] = "punctuation";
				index = end + 1;
				continue;
			}
			const kind: TokenKind = BASH_KEYWORDS.has(word)
				? "keyword"
				: /^\d+$/.test(word)
					? "number"
					: command
						? "function"
						: "plain";
			kinds.fill(kind, index, end);
			// A keyword like `then` or `do` is followed by another command.
			command = kind === "keyword" && word !== "in" && word !== "function";
			index = end;
			continue;
		}
		index++;
	}
}

/** One token kind per UTF-16 code unit of `code`. */
function tokenize(code: string, language: CodeMorphLanguage) {
	const kinds = new Array<TokenKind>(code.length).fill("plain");
	if (language === "css") scanCss(code, kinds);
	else if (language === "bash") scanBash(code, kinds);
	else scanScript(code, language === "tsx", kinds);
	return kinds;
}

// ── Diff ────────────────────────────────────────────────────────────────

type Op =
	| { type: "keep"; a: number; b: number }
	| { type: "delete"; a: number }
	| { type: "insert"; b: number };

/**
 * Longest common subsequence edit script. The common prefix and suffix are
 * trimmed first, so typical edits only fill a small table.
 */
function diff<T>(
	a: readonly T[],
	b: readonly T[],
	equal: (x: T, y: T) => boolean,
) {
	let start = 0;
	while (start < a.length && start < b.length && equal(a[start], b[start]))
		start++;
	let endA = a.length;
	let endB = b.length;
	while (endA > start && endB > start && equal(a[endA - 1], b[endB - 1])) {
		endA--;
		endB--;
	}
	const rows = endA - start;
	const cols = endB - start;
	const width = cols + 1;
	const table = new Uint32Array((rows + 1) * width);
	for (let i = rows - 1; i >= 0; i--) {
		for (let j = cols - 1; j >= 0; j--) {
			table[i * width + j] = equal(a[start + i], b[start + j])
				? table[(i + 1) * width + j + 1] + 1
				: Math.max(table[(i + 1) * width + j], table[i * width + j + 1]);
		}
	}
	const ops: Op[] = [];
	for (let k = 0; k < start; k++) ops.push({ type: "keep", a: k, b: k });
	let i = 0;
	let j = 0;
	while (i < rows || j < cols) {
		if (i < rows && j < cols && equal(a[start + i], b[start + j])) {
			ops.push({ type: "keep", a: start + i, b: start + j });
			i++;
			j++;
		} else if (
			i < rows &&
			(j >= cols || table[(i + 1) * width + j] >= table[i * width + j + 1])
		) {
			ops.push({ type: "delete", a: start + i });
			i++;
		} else {
			ops.push({ type: "insert", b: start + j });
			j++;
		}
	}
	for (let k = 0; k < a.length - endA; k++) {
		ops.push({ type: "keep", a: endA + k, b: endB + k });
	}
	return ops;
}

type Hunk =
	| { type: "keep"; a: number; b: number }
	| { type: "change"; deletes: number[]; inserts: number[] };

/** Groups an edit script into kept items and runs of deletes + inserts. */
function toHunks(ops: Op[]) {
	const hunks: Hunk[] = [];
	for (const op of ops) {
		if (op.type === "keep") {
			hunks.push(op);
			continue;
		}
		let last = hunks[hunks.length - 1];
		if (last?.type !== "change") {
			last = { type: "change", deletes: [], inserts: [] };
			hunks.push(last);
		}
		if (op.type === "delete") last.deletes.push(op.a);
		else last.inserts.push(op.b);
	}
	return hunks;
}

/**
 * A single letter or digit that happens to match inside a rewritten word
 * (the `e` in `useState` → `useReducer`) reads as jitter, so it joins the
 * change around it. Whitespace and punctuation always stay put.
 */
function absorbStrayKeeps(hunks: Hunk[], a: string[]) {
	const result: Hunk[] = [];
	for (let index = 0; index < hunks.length; index++) {
		const hunk = hunks[index];
		const before = result[result.length - 1];
		const after = hunks[index + 1];
		if (
			hunk.type === "keep" &&
			before?.type === "change" &&
			after?.type === "change" &&
			/^[A-Za-z0-9]$/.test(a[hunk.a]) &&
			before.deletes.length + before.inserts.length >= 2 &&
			after.deletes.length + after.inserts.length >= 2
		) {
			before.deletes.push(hunk.a, ...after.deletes);
			before.inserts.push(hunk.b, ...after.inserts);
			index++;
			continue;
		}
		if (hunk.type === "change" && before?.type === "change") {
			before.deletes.push(...hunk.deletes);
			before.inserts.push(...hunk.inserts);
			continue;
		}
		result.push(hunk);
	}
	return result;
}

function similarity(a: string, b: string) {
	if (!a.length && !b.length) return 1;
	const ops = diff(Array.from(a), Array.from(b), Object.is);
	const kept = ops.filter((op) => op.type === "keep").length;
	return (2 * kept) / (a.length + b.length);
}

/**
 * Pairs removed lines with added lines inside one hunk, in order, so a line
 * that was edited morphs in place rather than leaving and re-entering.
 */
function pairLines(deleted: string[], inserted: string[]) {
	const pairs = new Map<number, number>();
	const rows = deleted.length;
	const cols = inserted.length;
	if (!rows || !cols) return pairs;
	if (rows * cols > 144) {
		for (let k = 0; k < Math.min(rows, cols); k++) pairs.set(k, k);
		return pairs;
	}
	const score = (i: number, j: number) => {
		const value = similarity(deleted[i], inserted[j]);
		return value >= 0.3 ? value : Number.NEGATIVE_INFINITY;
	};
	const best = Array.from({ length: rows + 1 }, () =>
		new Array<number>(cols + 1).fill(0),
	);
	const scores = Array.from({ length: rows }, (_, i) =>
		Array.from({ length: cols }, (_, j) => score(i, j)),
	);
	for (let i = rows - 1; i >= 0; i--) {
		for (let j = cols - 1; j >= 0; j--) {
			best[i][j] = Math.max(
				best[i + 1][j],
				best[i][j + 1],
				scores[i][j] + best[i + 1][j + 1],
			);
		}
	}
	let i = 0;
	let j = 0;
	while (i < rows && j < cols) {
		if (
			scores[i][j] > 0 &&
			Math.abs(best[i][j] - (scores[i][j] + best[i + 1][j + 1])) < 1e-9
		) {
			pairs.set(i, j);
			i++;
			j++;
		} else if (best[i][j] === best[i + 1][j]) i++;
		else j++;
	}
	return pairs;
}

// ── Model ───────────────────────────────────────────────────────────────

interface Cell {
	id: number;
	char: string;
	kind: TokenKind;
	/** The character this cell is cross-fading away from, if any. */
	ghost: string | null;
	ghostKind: TokenKind;
	exiting: boolean;
}

interface Line {
	id: number;
	cells: Cell[];
	exiting: boolean;
	/** Whole-line swap (long snippets): the text fading out behind it. */
	ghost: Cell[] | null;
}

interface Glyph {
	char: string;
	kind: TokenKind;
}

/** Splits text into lines of glyphs with their token kinds. */
function toGlyphLines(text: string, language: CodeMorphLanguage) {
	const kinds = tokenize(text, language);
	const lines: Glyph[][] = [[]];
	let offset = 0;
	for (const char of text) {
		if (char === "\n") lines.push([]);
		else lines[lines.length - 1].push({ char, kind: kinds[offset] ?? "plain" });
		offset += char.length;
	}
	return lines;
}

export function normalizeCode(code: string) {
	return code.replace(/\r\n?/g, "\n").replace(/\t/g, "  ");
}

function liveCells(line: Line) {
	return line.cells.filter((cell) => !cell.exiting);
}

function lineText(cells: readonly Cell[]) {
	return cells.map((cell) => cell.char).join("");
}

function modelText(lines: readonly Line[]) {
	return lines
		.filter((line) => !line.exiting)
		.map((line) => lineText(liveCells(line)))
		.join("\n");
}

/** `[width or height, opacity, ghost opacity]`, each 0-1. */
type Vector = [number, number, number];

interface Track {
	from: Vector;
	to: Vector;
	value: Vector;
	start: number;
	duration: number;
}

const EASE = cubicBezier(0.23, 1, 0.32, 1);
/** Blur, in px, of a fully faded glyph. */
const BLUR_PX = 4;
/** Total stagger never exceeds this, so big edits still finish promptly. */
const MAX_SPREAD_MS = 720;
const CARET_BLINK_MS = 530;

function blur(opacity: number) {
	const amount = (1 - opacity) * BLUR_PX;
	return amount < 0.05 ? "none" : `blur(${amount.toFixed(2)}px)`;
}

// ── Context ─────────────────────────────────────────────────────────────

interface CodeMorphContextValue {
	target: string;
	language: CodeMorphLanguage;
	paused: boolean;
	setPaused: (paused: boolean) => void;
	cycling: boolean;
	reducedMotion: boolean;
	duration: number;
	stagger: number;
	charLimit: number;
	title?: ReactNode;
	label: string;
	onMorphStart: () => void;
	onMorphEnd: () => void;
}

const CodeMorphContext = createContext<CodeMorphContextValue | null>(null);

function useCodeMorph(part: string) {
	const context = useContext(CodeMorphContext);
	if (!context) throw new Error(`<${part}> must be used inside <CodeMorph>.`);
	return context;
}

// ── Root ────────────────────────────────────────────────────────────────

export interface CodeMorphHandle {
	/** Morph to the next snippet (wraps around). */
	next: () => void;
	/** Morph to the previous snippet (wraps around). */
	previous: () => void;
	/** Morph to a snippet by index. */
	goTo: (index: number) => void;
}

export interface CodeMorphProps
	extends Omit<ComponentProps<"div">, "children" | "ref" | "title"> {
	/** Snippets to cycle through when uncontrolled. */
	snippets?: readonly string[];
	/** Controlled code. When set, the block morphs whenever it changes and `snippets` is ignored. */
	code?: string;
	/** Controlled snippet index. */
	index?: number;
	/** Initial snippet index when uncontrolled. */
	defaultIndex?: number;
	/** Called with the new index when the cycle or the handle moves. */
	onIndexChange?: (index: number) => void;
	/** Language used to colour tokens. */
	language?: CodeMorphLanguage;
	/** Cycle through `snippets` on its own. */
	autoPlay?: boolean;
	/** Ms a settled snippet stays before the next morph starts. */
	loopDelay?: number;
	/** Wrap from the last snippet back to the first. */
	loop?: boolean;
	/** Controlled pause. Pausing freezes a running morph on its current frame. */
	paused?: boolean;
	/** Initial pause state when uncontrolled. */
	defaultPaused?: boolean;
	/** Called when the pause button toggles. */
	onPausedChange?: (paused: boolean) => void;
	/** Ms each character takes to enter or leave. */
	duration?: number;
	/** Ms between characters, in diff order. Compressed for large edits. */
	stagger?: number;
	/**
	 * Above this many characters (old or new snippet), changed lines swap as
	 * whole lines instead of character by character.
	 */
	charLimit?: number;
	/** File name or caption in the header. Defaults to the language. */
	title?: ReactNode;
	/** Accessible name of the code region. */
	label?: string;
	/** Set to `false` to swap instantly, as with reduced motion. */
	animated?: boolean;
	/** Called when a morph starts and when it settles. */
	onMorphStart?: () => void;
	onMorphEnd?: () => void;
	/** Compound parts. Defaults to `<CodeMorphHeader />` + `<CodeMorphCode />`. */
	children?: ReactNode;
	/** Exposes `next()`, `previous()` and `goTo()`. */
	ref?: Ref<CodeMorphHandle>;
}

export function CodeMorph({
	snippets = [],
	code,
	index: indexProp,
	defaultIndex = 0,
	onIndexChange,
	language = "tsx",
	autoPlay = false,
	loopDelay = 1600,
	loop = true,
	paused: pausedProp,
	defaultPaused = false,
	onPausedChange,
	duration = 220,
	stagger = 12,
	charLimit = 500,
	title,
	label = "Code",
	animated = true,
	onMorphStart,
	onMorphEnd,
	children,
	className,
	ref,
	...props
}: CodeMorphProps) {
	const osReducedMotion = useReducedMotion();
	const configReducedMotion = useReducedMotionConfig();
	const reducedMotion = Boolean(
		osReducedMotion || configReducedMotion || !animated,
	);

	const [innerIndex, setInnerIndex] = useState(defaultIndex);
	const count = snippets.length;
	const rawIndex = indexProp ?? innerIndex;
	const index = count ? ((rawIndex % count) + count) % count : 0;
	const target = normalizeCode(code ?? snippets[index] ?? "");

	const [innerPaused, setInnerPaused] = useState(defaultPaused);
	const paused = pausedProp ?? innerPaused;
	const setPaused = useCallback(
		(value: boolean) => {
			setInnerPaused(value);
			onPausedChange?.(value);
		},
		[onPausedChange],
	);

	const cycling = code === undefined && count > 1;
	const [morphing, setMorphing] = useState(false);
	const [visible, setVisible] = useState(true);
	const rootRef = useRef<HTMLDivElement>(null);

	const goTo = useCallback(
		(next: number) => {
			if (!count) return;
			const wrapped = ((next % count) + count) % count;
			if (indexProp === undefined) setInnerIndex(wrapped);
			onIndexChange?.(wrapped);
		},
		[count, indexProp, onIndexChange],
	);

	useImperativeHandle(ref, () => ({
		next: () => goTo(index + 1),
		previous: () => goTo(index - 1),
		goTo,
	}));

	// Offscreen or in a hidden tab, the cycle waits.
	useEffect(() => {
		const root = rootRef.current;
		if (!root) return;
		let inView = true;
		const update = () => setVisible(inView && !document.hidden);
		const observer = new IntersectionObserver(([entry]) => {
			inView = entry?.isIntersecting ?? true;
			update();
		});
		observer.observe(root);
		document.addEventListener("visibilitychange", update);
		return () => {
			observer.disconnect();
			document.removeEventListener("visibilitychange", update);
		};
	}, []);

	const atEnd = !loop && index >= count - 1;
	useEffect(() => {
		if (!autoPlay || !cycling || paused || morphing || !visible || atEnd)
			return;
		const timer = window.setTimeout(() => goTo(index + 1), loopDelay);
		return () => window.clearTimeout(timer);
	}, [
		autoPlay,
		cycling,
		paused,
		morphing,
		visible,
		atEnd,
		loopDelay,
		goTo,
		index,
	]);

	const latest = useRef({ onMorphStart, onMorphEnd });
	latest.current = { onMorphStart, onMorphEnd };
	const handleMorphStart = useCallback(() => {
		setMorphing(true);
		latest.current.onMorphStart?.();
	}, []);
	const handleMorphEnd = useCallback(() => {
		setMorphing(false);
		latest.current.onMorphEnd?.();
	}, []);

	const context: CodeMorphContextValue = {
		target,
		language,
		paused,
		setPaused,
		cycling: cycling && autoPlay,
		reducedMotion,
		duration,
		stagger,
		charLimit,
		title,
		label,
		onMorphStart: handleMorphStart,
		onMorphEnd: handleMorphEnd,
	};

	return (
		<CodeMorphContext.Provider value={context}>
			<div
				ref={rootRef}
				data-slot="code-morph"
				data-state={morphing ? "morphing" : "idle"}
				data-paused={paused ? "" : undefined}
				data-language={language}
				className={cn(
					"overflow-hidden rounded-xl border bg-card text-card-foreground shadow-xs",
					PALETTE,
					className,
				)}
				{...props}
			>
				{children ?? (
					<>
						<CodeMorphHeader />
						<CodeMorphCode />
					</>
				)}
			</div>
		</CodeMorphContext.Provider>
	);
}

// ── Header parts ────────────────────────────────────────────────────────

const iconButton =
	"inline-flex h-7 cursor-pointer items-center gap-1.5 rounded-md px-2 font-medium text-muted-foreground text-xs outline-none transition-[background-color,color,scale] duration-150 ease-out [-webkit-tap-highlight-color:transparent] hover:bg-muted hover:text-foreground focus-visible:outline-2 focus-visible:outline-ring focus-visible:outline-solid focus-visible:outline-offset-1 active:scale-[0.97] motion-reduce:transition-none motion-reduce:active:scale-100";

export interface CodeMorphHeaderProps extends ComponentProps<"div"> {}

/** The bar above the code: title on the left, controls on the right. */
export function CodeMorphHeader({
	className,
	children,
	...props
}: CodeMorphHeaderProps) {
	const { cycling } = useCodeMorph("CodeMorphHeader");
	return (
		<div
			data-slot="code-morph-header"
			className={cn(
				"flex h-10 items-center gap-1 border-b bg-muted/40 pr-1.5 pl-3.5",
				className,
			)}
			{...props}
		>
			{children ?? (
				<>
					<CodeMorphTitle />
					<div className="ml-auto flex items-center gap-0.5">
						{cycling ? <CodeMorphPauseButton /> : null}
						<CodeMorphCopyButton />
					</div>
				</>
			)}
		</div>
	);
}

export interface CodeMorphTitleProps extends ComponentProps<"span"> {}

export function CodeMorphTitle({
	className,
	children,
	...props
}: CodeMorphTitleProps) {
	const { title, language } = useCodeMorph("CodeMorphTitle");
	return (
		<span
			data-slot="code-morph-title"
			className={cn(
				"min-w-0 truncate font-mono text-muted-foreground text-xs",
				className,
			)}
			{...props}
		>
			{children ?? title ?? language}
		</span>
	);
}

export interface CodeMorphPauseButtonProps
	extends Omit<ComponentProps<"button">, "children"> {
	/** Visible label. It stays the same; `aria-pressed` carries the state. */
	label?: string;
}

/** Freezes the cycle, and any running morph, on its current frame. */
export function CodeMorphPauseButton({
	label = "Pause",
	className,
	onClick,
	...props
}: CodeMorphPauseButtonProps) {
	const { paused, setPaused } = useCodeMorph("CodeMorphPauseButton");
	return (
		<button
			type="button"
			data-slot="code-morph-pause"
			aria-pressed={paused}
			onClick={(event) => {
				onClick?.(event);
				if (!event.defaultPrevented) setPaused(!paused);
			}}
			className={cn(iconButton, "aria-pressed:text-foreground", className)}
			{...props}
		>
			{paused ? (
				<PlayIcon aria-hidden="true" className="size-3.5" />
			) : (
				<PauseIcon aria-hidden="true" className="size-3.5" />
			)}
			<span>{label}</span>
		</button>
	);
}

export interface CodeMorphCopyButtonProps
	extends Omit<ComponentProps<"button">, "children"> {
	/** Called after the target snippet is on the clipboard. */
	onCopied?: (text: string) => void;
}

/** Copies the target snippet, never an in-between frame. */
export function CodeMorphCopyButton({
	className,
	onClick,
	onCopied,
	...props
}: CodeMorphCopyButtonProps) {
	const { target } = useCodeMorph("CodeMorphCopyButton");
	const [copied, setCopied] = useState(false);
	useEffect(() => {
		if (!copied) return;
		const timer = window.setTimeout(() => setCopied(false), 1600);
		return () => window.clearTimeout(timer);
	}, [copied]);
	return (
		<button
			type="button"
			data-slot="code-morph-copy"
			aria-label="Copy code"
			onClick={async (event) => {
				onClick?.(event);
				if (event.defaultPrevented) return;
				try {
					await navigator.clipboard.writeText(target);
					setCopied(true);
					onCopied?.(target);
				} catch {
					// Clipboard blocked (permissions or insecure context): stay quiet.
				}
			}}
			className={cn(iconButton, "w-7 justify-center px-0", className)}
			{...props}
		>
			{copied ? (
				<CheckIcon aria-hidden="true" className="size-3.5 text-foreground" />
			) : (
				<CopyIcon aria-hidden="true" className="size-3.5" />
			)}
			<span role="status" className="sr-only">
				{copied ? "Copied" : ""}
			</span>
		</button>
	);
}

// ── Code ────────────────────────────────────────────────────────────────

let nextId = 1;
const newId = () => nextId++;

function buildLines(glyphLines: Glyph[][]): Line[] {
	return glyphLines.map((glyphs) => ({
		id: newId(),
		exiting: false,
		ghost: null,
		cells: glyphs.map((glyph) => ({
			id: newId(),
			char: glyph.char,
			kind: glyph.kind,
			ghost: null,
			ghostKind: "plain",
			exiting: false,
		})),
	}));
}

function Runs({ cells }: { cells: readonly Cell[] }) {
	const runs: { key: number; kind: TokenKind; text: string }[] = [];
	for (const cell of cells) {
		if (cell.exiting) continue;
		const last = runs[runs.length - 1];
		if (last && last.kind === cell.kind) last.text += cell.char;
		else runs.push({ key: cell.id, kind: cell.kind, text: cell.char });
	}
	return runs.map((run) => (
		<span key={run.key} style={{ color: TOKEN_COLOR[run.kind] }}>
			{run.text}
		</span>
	));
}

export interface CodeMorphCodeProps extends ComponentProps<"div"> {}

/** The morphing code. Screen readers get the target snippet once, as plain text. */
export function CodeMorphCode({ className, ...props }: CodeMorphCodeProps) {
	const {
		target,
		language,
		paused,
		reducedMotion,
		duration,
		stagger,
		charLimit,
		label,
		onMorphStart,
		onMorphEnd,
	} = useCodeMorph("CodeMorphCode");

	const [lines, setLines] = useState<Line[]>(() =>
		buildLines(toGlyphLines(target, language)),
	);
	const linesRef = useRef(lines);
	linesRef.current = lines;

	const tracks = useRef(new Map<number, Track>());
	const elements = useRef(new Map<number, HTMLElement>());
	const caretRef = useRef<HTMLSpanElement>(null);
	const front = useRef<{ id: number; at: number; edge: "start" | "end" }[]>([]);
	const clock = useRef(0);
	const morphStart = useRef(0);
	const frame = useRef(0);
	const lastTime = useRef<number | null>(null);
	const running = useRef(false);
	const pausedRef = useRef(paused);
	pausedRef.current = paused;
	const callbacks = useRef({ onMorphStart, onMorphEnd });
	callbacks.current = { onMorphStart, onMorphEnd };

	const register = useCallback(
		(id: number) => (element: HTMLElement | null) => {
			if (element) elements.current.set(id, element);
			else elements.current.delete(id);
		},
		[],
	);

	const paintCell = useCallback((element: HTMLElement, value: Vector) => {
		element.style.width = `${value[0]}ch`;
		const glyph = element.firstElementChild as HTMLElement | null;
		const ghost = glyph?.nextElementSibling as HTMLElement | null;
		if (glyph) {
			glyph.style.opacity = `${value[1]}`;
			glyph.style.filter = blur(value[1]);
		}
		if (ghost) {
			ghost.style.opacity = `${value[2]}`;
			ghost.style.filter = blur(value[2]);
		}
	}, []);

	const paintLine = useCallback((element: HTMLElement, value: Vector) => {
		element.style.height = `calc(${value[0]} * 1lh)`;
		const content = element.firstElementChild as HTMLElement | null;
		const ghost = content?.nextElementSibling as HTMLElement | null;
		if (content) {
			content.style.opacity = `${value[1]}`;
			content.style.filter = blur(value[1]);
		}
		if (ghost) {
			ghost.style.opacity = `${value[2]}`;
			ghost.style.filter = blur(value[2]);
		}
	}, []);

	const placeCaret = useCallback(() => {
		const caret = caretRef.current;
		if (!caret) return;
		const now = clock.current;
		let current: (typeof front.current)[number] | undefined;
		for (const entry of front.current) {
			if (entry.at <= now) current = entry;
			else break;
		}
		const element = current ? elements.current.get(current.id) : undefined;
		const container = caret.parentElement;
		if (!current || !element || !container) {
			caret.style.opacity = "0";
			return;
		}
		// A whole line is measured at the end of its text, a cell at its edge.
		const box =
			element.dataset.slot === "code-morph-line"
				? (element.firstElementChild?.lastElementChild ?? element)
				: element;
		const rect = box.getBoundingClientRect();
		const origin = container.getBoundingClientRect();
		// Rects are in screen px; undo any zoom or scale on an ancestor.
		const scale = container.offsetWidth
			? origin.width / container.offsetWidth
			: 1;
		// Centred on the cell edge, so it never sits on top of a glyph.
		const x =
			((current.edge === "end" ? rect.right : rect.left) - origin.left) /
				scale -
			1;
		const y = (element.getBoundingClientRect().top - origin.top) / scale;
		caret.style.transform = `translate(${x}px, ${y}px)`;
		// Solid as the edit starts, then a crisp on/off blink.
		caret.style.opacity =
			Math.floor((now - morphStart.current) / CARET_BLINK_MS) % 2 === 0
				? "1"
				: "0";
	}, []);

	const settle = useCallback(() => {
		running.current = false;
		lastTime.current = null;
		tracks.current.clear();
		front.current = [];
		if (caretRef.current) caretRef.current.style.opacity = "0";
		setLines((current) =>
			current
				.filter((line) => !line.exiting)
				.map((line) => ({
					...line,
					ghost: null,
					cells: line.cells
						.filter((cell) => !cell.exiting)
						.map((cell) => (cell.ghost ? { ...cell, ghost: null } : cell)),
				})),
		);
		callbacks.current.onMorphEnd();
	}, []);

	const step = useCallback(
		function step(time: number) {
			frame.current = 0;
			if (pausedRef.current || !running.current) {
				lastTime.current = null;
				return;
			}
			if (lastTime.current !== null) {
				// Cap a long gap (background tab) so the morph doesn't skip ahead.
				clock.current += Math.min(time - lastTime.current, 64);
			}
			lastTime.current = time;
			const now = clock.current;
			let done = true;
			for (const [id, track] of tracks.current) {
				const t = (now - track.start) / track.duration;
				if (t < 1) done = false;
				const eased = t <= 0 ? 0 : t >= 1 ? 1 : EASE(t);
				for (let k = 0; k < 3; k++) {
					track.value[k] =
						track.from[k] + (track.to[k] - track.from[k]) * eased;
				}
				const element = elements.current.get(id);
				if (!element) continue;
				if (element.dataset.slot === "code-morph-line")
					paintLine(element, track.value);
				else paintCell(element, track.value);
			}
			if (done) {
				settle();
				return;
			}
			placeCaret();
			frame.current = requestAnimationFrame(step);
		},
		[paintCell, paintLine, placeCaret, settle],
	);

	const wake = useCallback(() => {
		if (frame.current || pausedRef.current || !running.current) return;
		frame.current = requestAnimationFrame(step);
	}, [step]);

	useEffect(() => {
		if (paused) {
			cancelAnimationFrame(frame.current);
			frame.current = 0;
			lastTime.current = null;
		} else {
			wake();
		}
	}, [paused, wake]);

	useEffect(
		() => () => {
			cancelAnimationFrame(frame.current);
			frame.current = 0;
		},
		[],
	);

	const shown = useRef({ target, language });

	// Morph whenever the target or the language changes.
	useLayoutEffect(() => {
		const previous = shown.current;
		if (previous.target === target && previous.language === language) return;
		shown.current = { target, language };
		const glyphLines = toGlyphLines(target, language);
		const current = linesRef.current;

		// Same text, new language: recolour in place.
		if (previous.target === target && modelText(current) === target) {
			setLines(
				current.map((line, lineIndex) => {
					if (line.exiting) return line;
					const glyphs = glyphLines[lineIndex] ?? [];
					let column = 0;
					return {
						...line,
						cells: line.cells.map((cell) =>
							cell.exiting
								? cell
								: { ...cell, kind: glyphs[column++]?.kind ?? cell.kind },
						),
					};
				}),
			);
			return;
		}

		if (reducedMotion) {
			cancelAnimationFrame(frame.current);
			frame.current = 0;
			running.current = false;
			tracks.current.clear();
			front.current = [];
			if (caretRef.current) caretRef.current.style.opacity = "0";
			setLines(buildLines(glyphLines));
			return;
		}

		const oldLines = current.filter((line) => !line.exiting);
		const oldTexts = oldLines.map((line) => lineText(liveCells(line)));
		const newTexts = glyphLines.map((glyphs) =>
			glyphs.map((glyph) => glyph.char).join(""),
		);
		const whole =
			Math.max(modelText(current).length, target.length) > charLimit;
		const lineHunks = toHunks(diff(oldTexts, newTexts, Object.is));

		// What each live old line becomes.
		type Fate =
			| { type: "keep"; b: number }
			| { type: "edit"; b: number }
			| { type: "delete" };
		const fates = new Map<number, Fate>();
		// New lines that have no old line, keyed by the old line they follow.
		const inserts = new Map<number, number[]>();
		let lastOld = -1;
		for (const hunk of lineHunks) {
			if (hunk.type === "keep") {
				fates.set(oldLines[hunk.a].id, { type: "keep", b: hunk.b });
				lastOld = hunk.a;
				continue;
			}
			const pairs = pairLines(
				hunk.deletes.map((a) => oldTexts[a]),
				hunk.inserts.map((b) => newTexts[b]),
			);
			const paired = new Set(pairs.values());
			let anchor = lastOld;
			let insertCursor = 0;
			hunk.deletes.forEach((a, k) => {
				const pairedWith = pairs.get(k);
				if (pairedWith !== undefined) {
					// Unpaired inserts that come before this pair attach before it.
					while (insertCursor < pairedWith) {
						if (!paired.has(insertCursor)) {
							const list = inserts.get(anchor) ?? [];
							list.push(hunk.inserts[insertCursor]);
							inserts.set(anchor, list);
						}
						insertCursor++;
					}
					insertCursor = pairedWith + 1;
					fates.set(oldLines[a].id, {
						type: "edit",
						b: hunk.inserts[pairedWith],
					});
				} else {
					fates.set(oldLines[a].id, { type: "delete" });
				}
				anchor = a;
			});
			while (insertCursor < hunk.inserts.length) {
				if (!paired.has(insertCursor)) {
					const list = inserts.get(anchor) ?? [];
					list.push(hunk.inserts[insertCursor]);
					inserts.set(anchor, list);
				}
				insertCursor++;
			}
			lastOld = hunk.deletes.length
				? hunk.deletes[hunk.deletes.length - 1]
				: lastOld;
		}

		// Changes in document order, for the stagger and the caret.
		const changes: {
			id: number;
			kind: "cell" | "line";
			from: Vector;
			to: Vector;
			edge: "start" | "end";
			/** Line height tracks start with the first or last cell of their line. */
			anchorFirst?: number;
			anchorLast?: number;
		}[] = [];
		const currentValue = (id: number, rest: Vector): Vector => {
			const track = tracks.current.get(id);
			return track ? [...track.value] : [...rest];
		};
		const newCell = (glyph: Glyph): Cell => ({
			id: newId(),
			char: glyph.char,
			kind: glyph.kind,
			ghost: null,
			ghostKind: "plain",
			exiting: false,
		});

		const exitCell = (cell: Cell): Cell => {
			changes.push({
				id: cell.id,
				kind: "cell",
				from: currentValue(cell.id, [1, 1, 0]),
				to: [0, 0, 0],
				edge: "start",
			});
			return { ...cell, exiting: true };
		};
		const enterCell = (glyph: Glyph): Cell => {
			const cell = newCell(glyph);
			changes.push({
				id: cell.id,
				kind: "cell",
				from: [0, 0, 0],
				to: [1, 1, 0],
				edge: "end",
			});
			return cell;
		};
		const replaceCell = (cell: Cell, glyph: Glyph): Cell => {
			const value = currentValue(cell.id, [1, 1, 0]);
			// Fade out whichever character is the more visible one now.
			const keepGhost = cell.ghost !== null && value[2] > value[1];
			changes.push({
				id: cell.id,
				kind: "cell",
				from: [value[0], 0, keepGhost ? value[2] : value[1]],
				to: [1, 1, 0],
				edge: "end",
			});
			return {
				...cell,
				char: glyph.char,
				kind: glyph.kind,
				ghost: keepGhost ? cell.ghost : cell.char,
				ghostKind: keepGhost ? cell.ghostKind : cell.kind,
			};
		};

		const morphCells = (line: Line, glyphs: Glyph[]): Cell[] => {
			const live = liveCells(line);
			const a = live.map((cell) => cell.char);
			const hunks = absorbStrayKeeps(
				toHunks(
					diff(
						a,
						glyphs.map((glyph) => glyph.char),
						Object.is,
					),
				),
				a,
			);
			// Fate of each live cell, and new cells to add before a live cell.
			const fate = new Map<number, Cell>();
			const before = new Map<number, Cell[]>();
			const tail: Cell[] = [];
			const addBefore = (liveIndex: number, cell: Cell) => {
				if (liveIndex >= live.length) tail.push(cell);
				else {
					const list = before.get(live[liveIndex].id) ?? [];
					list.push(cell);
					before.set(live[liveIndex].id, list);
				}
			};
			let cursor = 0;
			for (const hunk of hunks) {
				if (hunk.type === "keep") {
					const cell = live[hunk.a];
					fate.set(cell.id, { ...cell, kind: glyphs[hunk.b].kind });
					cursor = hunk.a + 1;
					continue;
				}
				const swaps = Math.min(hunk.deletes.length, hunk.inserts.length);
				for (let k = 0; k < swaps; k++) {
					const cell = live[hunk.deletes[k]];
					fate.set(cell.id, replaceCell(cell, glyphs[hunk.inserts[k]]));
				}
				for (let k = swaps; k < hunk.deletes.length; k++) {
					const cell = live[hunk.deletes[k]];
					fate.set(cell.id, exitCell(cell));
				}
				const at = hunk.deletes.length
					? hunk.deletes[hunk.deletes.length - 1] + 1
					: cursor;
				for (let k = swaps; k < hunk.inserts.length; k++) {
					addBefore(at, enterCell(glyphs[hunk.inserts[k]]));
				}
				if (hunk.deletes.length) cursor = at;
			}
			const result: Cell[] = [];
			for (const cell of line.cells) {
				for (const added of before.get(cell.id) ?? []) result.push(added);
				result.push(cell.exiting ? cell : (fate.get(cell.id) ?? cell));
			}
			result.push(...tail);
			return result;
		};

		// Changes are pushed while building, so build in document order.
		const nextLines: Line[] = [];
		const insertLines = (after: number) => {
			for (const b of inserts.get(after) ?? []) {
				const id = newId();
				const firstChange = changes.length;
				const cells = whole
					? glyphLines[b].map(newCell)
					: glyphLines[b].map(enterCell);
				changes.push({
					id,
					kind: "line",
					from: [0, whole ? 0 : 1, 0],
					to: [1, 1, 0],
					edge: "end",
					anchorFirst: firstChange,
				});
				nextLines.push({ id, exiting: false, ghost: null, cells });
			}
		};
		insertLines(-1);
		let oldIndex = 0;
		for (const line of current) {
			if (line.exiting) {
				nextLines.push(line);
				continue;
			}
			const fate = fates.get(line.id);
			if (fate?.type === "keep") {
				const glyphs = glyphLines[fate.b];
				let column = 0;
				nextLines.push({
					...line,
					cells: line.cells.map((cell) =>
						cell.exiting
							? cell
							: { ...cell, kind: glyphs[column++]?.kind ?? cell.kind },
					),
				});
			} else if (fate?.type === "edit") {
				if (whole) {
					const value = currentValue(line.id, [1, 1, 0]);
					changes.push({
						id: line.id,
						kind: "line",
						from: [value[0], 0, Math.max(value[1], value[2])],
						to: [1, 1, 0],
						edge: "end",
					});
					nextLines.push({
						...line,
						ghost: liveCells(line).map((cell) => ({ ...cell, ghost: null })),
						cells: glyphLines[fate.b].map(newCell),
					});
				} else {
					nextLines.push({
						...line,
						cells: morphCells(line, glyphLines[fate.b]),
					});
				}
			} else {
				const firstChange = changes.length;
				const cells = whole
					? line.cells
					: line.cells.map((cell) => (cell.exiting ? cell : exitCell(cell)));
				changes.push({
					id: line.id,
					kind: "line",
					from: currentValue(line.id, [1, 1, 0]),
					to: [0, whole ? 0 : 1, 0],
					edge: "start",
					anchorLast: firstChange,
				});
				nextLines.push({ ...line, exiting: true, cells });
			}
			insertLines(oldIndex);
			oldIndex++;
		}

		if (!changes.length) {
			setLines(nextLines);
			return;
		}

		// Stagger by diff index. Line height tracks ride with their cells: an
		// entering line opens as its first character starts, a leaving line
		// closes as its last one starts.
		const gap = Math.min(
			stagger,
			MAX_SPREAD_MS / Math.max(changes.length - 1, 1),
		);
		const now = clock.current;
		const order: number[] = [];
		let counter = 0;
		const nextFront: typeof front.current = [];
		changes.forEach((change, changeIndex) => {
			// A line's own cells were pushed just before it. An empty line gets
			// a beat of its own.
			let slot: number;
			if (change.kind === "cell" || whole) slot = counter++;
			else if (
				change.anchorFirst !== undefined &&
				change.anchorFirst < changeIndex
			)
				slot = order[change.anchorFirst];
			else if (
				change.anchorLast !== undefined &&
				change.anchorLast < changeIndex
			)
				slot = counter - 1;
			else slot = counter++;
			order[changeIndex] = slot;
			const start = now + slot * gap;
			tracks.current.set(change.id, {
				from: change.from,
				to: change.to,
				value: [...change.from],
				start,
				duration: Math.max(duration, 1),
			});
			if (change.kind === "cell" || whole) {
				nextFront.push({ id: change.id, at: start, edge: change.edge });
			}
		});
		front.current = nextFront.sort((x, y) => x.at - y.at);

		setLines(nextLines);
		if (!running.current) {
			morphStart.current = now;
			running.current = true;
			callbacks.current.onMorphStart();
		}
		wake();
	}, [target, language, reducedMotion, charLimit, duration, stagger, wake]);

	// Paint every animated element at its current value after React commits,
	// so a re-render never flashes the resting style.
	// biome-ignore lint/correctness/useExhaustiveDependencies: `lines` is the trigger; the values live in refs
	useLayoutEffect(() => {
		for (const [id, track] of tracks.current) {
			const element = elements.current.get(id);
			if (!element) continue;
			if (element.dataset.slot === "code-morph-line")
				paintLine(element, track.value);
			else paintCell(element, track.value);
		}
		if (running.current) placeCaret();
	}, [lines, paintCell, paintLine, placeCaret]);

	const animatedIds = tracks.current;

	return (
		<div
			data-slot="code-morph-code"
			role="region"
			aria-label={label}
			// biome-ignore lint/a11y/noNoninteractiveTabindex: a scrollable code region must be reachable by keyboard
			tabIndex={0}
			className={cn(
				"overflow-x-auto overscroll-x-contain font-mono text-[13px] leading-6 outline-none focus-visible:outline-2 focus-visible:outline-ring focus-visible:outline-solid focus-visible:-outline-offset-2",
				className,
			)}
			{...props}
		>
			<pre className="sr-only">{target}</pre>
			<div
				aria-hidden="true"
				data-slot="code-morph-lines"
				className="relative w-max min-w-full px-4 py-3 [font-variant-ligatures:none]"
			>
				{lines.map((line) => {
					const lineTrack = animatedIds.has(line.id);
					return (
						<div
							key={line.id}
							ref={register(line.id)}
							data-slot="code-morph-line"
							className="relative h-[1lh] whitespace-pre [overflow-y:clip]"
						>
							<span className="block">
								{line.cells.some((cell) => animatedIds.has(cell.id)) ? (
									line.cells.map((cell) =>
										animatedIds.has(cell.id) ? (
											<span
												key={`a${cell.id}`}
												ref={register(cell.id)}
												data-slot="code-morph-cell"
												className="relative inline-block h-[1lh] w-[1ch] align-top"
											>
												<span
													className="absolute top-0 left-1/2 -translate-x-1/2"
													style={{
														color: TOKEN_COLOR[cell.kind],
														transition: "color 220ms ease-out",
													}}
												>
													{cell.char}
												</span>
												{cell.ghost !== null ? (
													<span
														className="absolute top-0 left-1/2 -translate-x-1/2"
														style={{ color: TOKEN_COLOR[cell.ghostKind] }}
													>
														{cell.ghost}
													</span>
												) : null}
											</span>
										) : cell.exiting ? null : (
											<span
												key={`p${cell.id}`}
												style={{
													color: TOKEN_COLOR[cell.kind],
													transition: "color 220ms ease-out",
												}}
											>
												{cell.char}
											</span>
										),
									)
								) : (
									<Runs cells={line.cells} />
								)}
							</span>
							{lineTrack && line.ghost ? (
								<span className="absolute inset-x-0 top-0 block">
									<Runs cells={line.ghost} />
								</span>
							) : null}
						</div>
					);
				})}
				<span
					ref={caretRef}
					data-slot="code-morph-caret"
					className="pointer-events-none absolute top-0 left-0 mt-[0.2lh] h-[0.6lh] w-0.5 rounded-full bg-foreground opacity-0"
				/>
			</div>
		</div>
	);
}

CodeMorph.Header = CodeMorphHeader;
CodeMorph.Title = CodeMorphTitle;
CodeMorph.PauseButton = CodeMorphPauseButton;
CodeMorph.CopyButton = CodeMorphCopyButton;
CodeMorph.Code = CodeMorphCode;

export default CodeMorph;
