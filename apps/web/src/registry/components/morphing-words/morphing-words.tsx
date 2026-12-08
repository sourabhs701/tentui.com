"use client";

import {
	AnimatePresence,
	type AnimationPlaybackControls,
	animate,
	motion,
	useReducedMotion,
} from "motion/react";
import {
	type ComponentProps,
	type CSSProperties,
	type Ref,
	useCallback,
	useEffect,
	useImperativeHandle,
	useLayoutEffect,
	useRef,
	useState,
} from "react";

import { cn } from "@/lib/utils";

/** Shared letters, entering letters and the slot width all ride this spring. */
const MORPH_SPRING = { type: "spring", stiffness: 320, damping: 30 } as const;
const EASE_OUT = [0.23, 1, 0.32, 1] as const;
/**
 * Entering letters clear their blur at the pace they rise, so a letter is
 * never solid while it still hangs below the baseline or a sliding shared
 * letter passes over it.
 */
const FADE_IN = { duration: 0.3, ease: [0.33, 0, 0.4, 1] } as const;
/** Exits are quicker than entrances so the old word clears the stage first. */
const FADE_OUT = { duration: 0.16, ease: EASE_OUT } as const;
const CROSSFADE = { duration: 0.2, ease: "easeOut" } as const;
const INSTANT = { duration: 0 } as const;
/** Seconds between entering letters. */
const STAGGER = 0.025;
const noop = () => {};

export interface MorphingWordsProps
	extends Omit<ComponentProps<"span">, "children" | "ref"> {
	/** The words to cycle through. Each entry may contain spaces. */
	words: readonly string[];
	/** Time each word stays on screen, in ms, counted from the start of its morph. */
	interval?: number;
	/** Controlled index of the visible word. */
	index?: number;
	/** Initial index when uncontrolled. */
	defaultIndex?: number;
	/** Called with the next index whenever the timer advances. */
	onIndexChange?: (index: number) => void;
	/** Wrap back to the first word. When `false`, the last word stays. */
	loop?: boolean;
	/** Hold the current word while a mouse pointer is over it. */
	pauseOnHover?: boolean;
	/** Stop cycling, for example from a pause toggle. */
	paused?: boolean;
	/**
	 * Reserve width so the slot never shrinks below it. `"longest"` reserves
	 * the widest word, so surrounding text never reflows.
	 */
	minWidth?: "longest" | CSSProperties["minWidth"];
	/** Announce each new word to screen readers through a polite live region. */
	announce?: boolean;
	ref?: Ref<HTMLSpanElement>;
}

type Glyph = {
	id: number;
	char: string;
	/** Left offset inside the slot, in local CSS px. */
	x: number;
	/** Entrance delay in seconds, so new letters cascade. */
	delay: number;
};

type Layout = { glyphs: Glyph[]; top: number; snap: boolean };

const segmenter =
	typeof Intl !== "undefined" && "Segmenter" in Intl
		? new Intl.Segmenter(undefined, { granularity: "grapheme" })
		: null;

/** Splits on graphemes so emoji, flags and combining marks stay whole. */
function toGraphemes(text: string) {
	if (!segmenter) return Array.from(text);
	return Array.from(segmenter.segment(text), (part) => part.segment);
}

/**
 * Pairs incoming letters with outgoing ones along their longest common
 * subsequence, so shared letters keep their identity and slide to their new
 * spot without crossing each other. When several pairings share that length
 * (the two e's of "developers" can both take the e of "designers"), the one
 * with the least total travel wins, so shared letters move as little as
 * possible. Unpaired letters get `null`.
 */
function pairLetters(previous: Glyph[], next: string[], xs: number[]) {
	const rows = previous.length;
	const cols = next.length;
	const grid = () =>
		Array.from({ length: rows + 1 }, () => new Array<number>(cols + 1).fill(0));
	// Best pairing of previous[i:] with next[j:]: most letters, then least travel.
	const pairs = grid();
	const travel = grid();
	const distance = (i: number, j: number) =>
		Math.abs(previous[i].x - (xs[j] ?? 0));
	const better = (count: number, cost: number, i: number, j: number) =>
		count > pairs[i][j] ||
		(count === pairs[i][j] && cost < travel[i][j] - 1e-6);

	for (let i = rows - 1; i >= 0; i--) {
		for (let j = cols - 1; j >= 0; j--) {
			pairs[i][j] = pairs[i + 1][j];
			travel[i][j] = travel[i + 1][j];
			if (better(pairs[i][j + 1], travel[i][j + 1], i, j)) {
				pairs[i][j] = pairs[i][j + 1];
				travel[i][j] = travel[i][j + 1];
			}
			if (previous[i].char === next[j]) {
				const count = pairs[i + 1][j + 1] + 1;
				const cost = travel[i + 1][j + 1] + distance(i, j);
				if (better(count, cost, i, j)) {
					pairs[i][j] = count;
					travel[i][j] = cost;
				}
			}
		}
	}

	const ids = new Array<number | null>(cols).fill(null);
	const same = (count: number, cost: number, i: number, j: number) =>
		count === pairs[i][j] && Math.abs(cost - travel[i][j]) < 1e-6;
	let i = 0;
	let j = 0;
	while (i < rows && j < cols) {
		if (
			previous[i].char === next[j] &&
			same(pairs[i + 1][j + 1] + 1, travel[i + 1][j + 1] + distance(i, j), i, j)
		) {
			ids[j] = previous[i].id;
			i++;
			j++;
		} else if (same(pairs[i + 1][j], travel[i + 1][j], i, j)) {
			i++;
		} else {
			j++;
		}
	}
	return ids;
}

/** Reads each grapheme's offset from the real text run, so kerning is kept. */
function measureWord(root: HTMLElement, sizer: HTMLElement) {
	const rootRect = root.getBoundingClientRect();
	// Undo ancestor transforms or zoom: rects are in screen px, styles are not.
	const scale = rootRect.width > 0 ? root.offsetWidth / rootRect.width : 1;
	const text = sizer.firstChild;
	const chars = text instanceof Text ? toGraphemes(text.data) : [];
	const sizerRect = sizer.getBoundingClientRect();
	const xs: number[] = [];

	if (text instanceof Text && chars.length > 0) {
		const range = document.createRange();
		let offset = 0;
		for (const char of chars) {
			range.setStart(text, offset);
			range.setEnd(text, offset + char.length);
			xs.push(
				sizer.offsetLeft +
					(range.getBoundingClientRect().left - sizerRect.left) * scale,
			);
			offset += char.length;
		}
	}

	return { chars, xs, width: sizerRect.width * scale };
}

export function MorphingWords({
	words,
	interval = 2400,
	index,
	defaultIndex = 0,
	onIndexChange,
	loop = true,
	pauseOnHover = true,
	paused = false,
	minWidth,
	announce = false,
	ref,
	className,
	style,
	onPointerEnter,
	onPointerLeave,
	...props
}: MorphingWordsProps) {
	const rootRef = useRef<HTMLSpanElement>(null);
	const sizerRef = useRef<HTMLSpanElement>(null);
	const longestRef = useRef<HTMLSpanElement>(null);
	const glyphsRef = useRef<Glyph[]>([]);
	const nextIdRef = useRef(0);
	const widthControlsRef = useRef<AnimationPlaybackControls | null>(null);
	const measuredRef = useRef({ word: "", width: 0 });

	const [layout, setLayout] = useState<Layout | null>(null);
	const [internalIndex, setInternalIndex] = useState(defaultIndex);
	const [hovered, setHovered] = useState(false);
	const [hidden, setHidden] = useState(false);
	const reducedMotion = useReducedMotion() ?? false;

	useImperativeHandle(ref, () => rootRef.current as HTMLSpanElement, []);

	const count = words.length;
	const rawIndex = index ?? internalIndex;
	const current = count > 0 ? ((rawIndex % count) + count) % count : 0;
	const word = words[current] ?? "";
	const reserveLongest = minWidth === "longest";
	// Stable across renders that pass a fresh array with the same words.
	const reserveKey = reserveLongest ? words.join("\n") : "";

	const latest = useRef({ onIndexChange, controlled: index !== undefined });
	useEffect(() => {
		latest.current = { onIndexChange, controlled: index !== undefined };
	});

	const goTo = useCallback((next: number) => {
		if (!latest.current.controlled) setInternalIndex(next);
		latest.current.onIndexChange?.(next);
	}, []);

	/**
	 * Measures the target word and lays its letters out. `snap` repositions
	 * without motion, for resizes and late-loading fonts.
	 */
	const sync = useCallback(
		(snap: boolean) => {
			const root = rootRef.current;
			const sizer = sizerRef.current;
			if (!root || !sizer) return;

			const { chars, xs, width } = measureWord(root, sizer);
			const computed = getComputedStyle(root);
			const chrome =
				Number.parseFloat(computed.paddingLeft) +
				Number.parseFloat(computed.paddingRight) +
				Number.parseFloat(computed.borderLeftWidth) +
				Number.parseFloat(computed.borderRightWidth);
			const reserved = longestRef.current?.offsetWidth ?? 0;
			const target = Math.max(width, reserved) + chrome;
			measuredRef.current = { word: chars.join(""), width };

			const previous = glyphsRef.current;
			const morph = !snap && !reducedMotion;
			// Reduced motion crossfades whole words, but an unchanged word (a
			// motion preference flip, a new reserve) keeps its letters.
			const sameWord =
				previous.map((glyph) => glyph.char).join("") === chars.join("");
			const ids =
				morph || snap || sameWord ? pairLetters(previous, chars, xs) : [];
			let entering = 0;
			const glyphs = chars.map((char, i) => {
				const id = ids[i];
				if (id != null) return { id, char, x: xs[i] ?? 0, delay: 0 };
				const delay = morph ? entering++ * STAGGER : 0;
				return { id: nextIdRef.current++, char, x: xs[i] ?? 0, delay };
			});
			glyphsRef.current = glyphs;

			widthControlsRef.current?.stop();
			if (morph && previous.length > 0) {
				widthControlsRef.current = animate(
					root,
					{ width: `${target}px` },
					MORPH_SPRING,
				);
			} else {
				root.style.width = `${target}px`;
			}

			setLayout({ glyphs, top: sizer.offsetTop, snap: snap || reducedMotion });
		},
		[reducedMotion],
	);

	// Lay out before paint so the first frame of a morph is never stale.
	// biome-ignore lint/correctness/useExhaustiveDependencies: a new word or reserve reshapes the letters
	useLayoutEffect(() => {
		sync(false);
	}, [sync, word, reserveKey]);

	useEffect(() => {
		const sizer = sizerRef.current;
		if (!sizer) return;
		// Font-size changes and late web fonts move every letter: snap to them.
		const resync = () => {
			const measured = measuredRef.current;
			const root = rootRef.current;
			if (!root || sizer.textContent !== measured.word) return;
			const { width } = measureWord(root, sizer);
			if (Math.abs(width - measured.width) > 0.5) sync(true);
		};
		const observer = new ResizeObserver(resync);
		observer.observe(sizer);
		void document.fonts?.ready.then(resync);
		return () => observer.disconnect();
	}, [sync]);

	useEffect(() => {
		const onVisibility = () => setHidden(document.hidden);
		onVisibility();
		document.addEventListener("visibilitychange", onVisibility);
		return () => document.removeEventListener("visibilitychange", onVisibility);
	}, []);

	const atEnd = !loop && current >= count - 1;
	const holding =
		count < 2 || paused || hidden || atEnd || (pauseOnHover && hovered);

	useEffect(() => {
		if (holding) return;
		const timer = window.setTimeout(
			() => goTo((current + 1) % count),
			Number.isFinite(interval) ? Math.max(0, interval) : 2400,
		);
		return () => window.clearTimeout(timer);
	}, [holding, current, count, interval, goTo]);

	useEffect(() => () => widthControlsRef.current?.stop(), []);

	const glyphTransition = (glyph: Glyph) =>
		layout?.snap
			? {
					x: INSTANT,
					y: INSTANT,
					filter: INSTANT,
					opacity: reducedMotion ? CROSSFADE : INSTANT,
				}
			: {
					x: MORPH_SPRING,
					y: { ...MORPH_SPRING, delay: glyph.delay },
					opacity: { ...FADE_IN, delay: glyph.delay },
					filter: { ...FADE_IN, delay: glyph.delay },
				};

	return (
		<span
			ref={rootRef}
			data-slot="morphing-words"
			data-ready={layout ? "" : undefined}
			className={cn(
				"relative inline-grid whitespace-pre align-baseline",
				className,
			)}
			style={{
				minWidth: reserveLongest ? undefined : minWidth,
				...style,
			}}
			onPointerEnter={(event) => {
				if (event.pointerType === "mouse") setHovered(true);
				onPointerEnter?.(event);
			}}
			onPointerLeave={(event) => {
				setHovered(false);
				onPointerLeave?.(event);
			}}
			{...props}
		>
			{/* The one copy assistive tech reads, inline with the surrounding text. */}
			<span
				className="sr-only"
				aria-live={announce ? "polite" : "off"}
				aria-atomic="true"
			>
				{word}
			</span>

			{/*
			 * The sizer holds the target word as one text run. It sets the slot's
			 * height and baseline, is measured for letter offsets, and shows the
			 * word itself until the animated letters take over after hydration.
			 */}
			<span
				ref={sizerRef}
				aria-hidden="true"
				data-slot="morphing-words-sizer"
				className={cn(
					"select-none justify-self-start [grid-area:1/1]",
					layout && "invisible",
				)}
			>
				{word}
			</span>

			{reserveLongest ? (
				<span
					aria-hidden="true"
					className="invisible inline-grid select-none justify-self-start [grid-area:1/1]"
				>
					{/* Stacked in one cell, the widest word sets the reserved width. */}
					<span ref={longestRef} className="inline-grid">
						{words.map((entry, entryIndex) => (
							<span
								// Words may repeat, so position is the identity.
								key={entryIndex}
								className="[grid-area:1/1]"
							>
								{entry}
							</span>
						))}
					</span>
				</span>
			) : null}

			{layout ? (
				<span
					aria-hidden="true"
					data-slot="morphing-words-glyphs"
					className="pointer-events-none absolute inset-0 select-none"
				>
					<AnimatePresence initial={false}>
						{layout.glyphs.map((glyph) => (
							<motion.span
								key={glyph.id}
								data-slot="morphing-words-glyph"
								className="absolute left-0 whitespace-pre"
								style={{ top: layout.top }}
								initial={
									reducedMotion
										? { opacity: 0, x: glyph.x }
										: {
												opacity: 0,
												x: glyph.x,
												y: "40%",
												filter: "blur(4px)",
											}
								}
								animate={
									reducedMotion
										? { opacity: 1, x: glyph.x }
										: { opacity: 1, x: glyph.x, y: "0%", filter: "blur(0px)" }
								}
								exit={
									reducedMotion
										? { opacity: 0, transition: CROSSFADE }
										: {
												opacity: 0,
												y: "-40%",
												filter: "blur(4px)",
												transition: {
													y: MORPH_SPRING,
													opacity: FADE_OUT,
													filter: FADE_OUT,
												},
											}
								}
								transition={glyphTransition(glyph)}
								// Keeps fade and blur on motion's frame loop with the x and y
								// springs, so every property of a letter shares one clock
								// (and frame-stepped captures render it).
								onUpdate={noop}
							>
								{glyph.char}
							</motion.span>
						))}
					</AnimatePresence>
				</span>
			) : null}
		</span>
	);
}
