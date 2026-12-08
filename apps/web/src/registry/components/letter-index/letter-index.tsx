"use client";

import {
	AnimatePresence,
	type MotionValue,
	motion,
	useMotionValue,
	useReducedMotion,
	useSpring,
	useTransform,
} from "motion/react";
import {
	type ComponentProps,
	type KeyboardEvent,
	type PointerEvent as ReactPointerEvent,
	useCallback,
	useEffect,
	useRef,
	useState,
} from "react";
import { useWebHaptics } from "web-haptics/react";

import { cn } from "@/lib/utils";

export const LETTER_INDEX_ALPHABET = Array.from(
	"ABCDEFGHIJKLMNOPQRSTUVWXYZ",
) as readonly string[];

/** Neighbours ease toward their new size instead of snapping. */
const MAGNIFY_SPRING = { stiffness: 350, damping: 30, mass: 0.6 } as const;
const BUBBLE_SPRING = { type: "spring", stiffness: 520, damping: 38 } as const;
/** Fisheye falloff, in rows: ~2.5 rows each side visibly grow. */
const FALLOFF_SIGMA = 1.35;
/** How far (px) a fully magnified letter leans out of the rail. */
const LEAN = 16;
/**
 * Grown letters push their neighbours apart by exactly the room they take, so
 * nothing overlaps. That room is borrowed evenly from the whole rail, up to
 * this share of each row, so the ends stay put; past it the rail grows.
 */
const MAX_COMPRESSION = 0.2;
/** A pointer down this soon after someone else scrolled is a scroll, not a jump. */
const SCROLL_GUARD_MS = 140;
/** Scrolls this soon after a jump are ours (the list following the rail). */
const OWN_SCROLL_MS = 600;

export interface LetterIndexProps
	extends Omit<ComponentProps<"nav">, "children" | "onChange"> {
	/** Letters on the rail, top to bottom. Defaults to A to Z. */
	letters?: readonly string[];
	/**
	 * Letter to the index of its first item. When given, letters without an
	 * entry are dimmed and can't be targeted. Omit it to make every letter
	 * available.
	 */
	sections?: Partial<Record<string, number>>;
	/** The active letter (controlled). */
	activeLetter?: string | null;
	/** The initially active letter (uncontrolled). */
	defaultActiveLetter?: string | null;
	/** Called when the user jumps to a letter, with that letter's section index. */
	onLetterChange?: (letter: string, index: number | undefined) => void;
	/** Show the large letter bubble while scrubbing. */
	bubble?: boolean;
	/** Peak scale of the letter under the pointer. `1` turns magnification off. */
	magnification?: number;
	/** Fire a selection haptic tick each time the active letter changes. */
	haptics?: boolean;
}

function clamp(value: number, min: number, max: number) {
	return Math.min(max, Math.max(min, value));
}

/** Abramowitz and Stegun 7.1.26; error below 1.5e-7. */
function erf(value: number) {
	const sign = Math.sign(value);
	const x = Math.abs(value);
	const t = 1 / (1 + 0.3275911 * x);
	const poly =
		t *
		(0.254829592 +
			t *
				(-0.284496736 +
					t * (1.421413741 + t * (-1.453152027 + t * 1.061405429))));
	return sign * (1 - poly * Math.exp(-x * x));
}

/** Extra rows the fisheye adds between the rail's top and `row`. */
function grownRows(row: number, pointer: number, extra: number) {
	const k = FALLOFF_SIGMA * Math.SQRT2;
	return (
		extra *
		FALLOFF_SIGMA *
		Math.sqrt(Math.PI / 2) *
		(erf((row - pointer) / k) + erf(pointer / k))
	);
}

export function LetterIndex({
	letters = LETTER_INDEX_ALPHABET,
	sections,
	activeLetter: activeLetterProp,
	defaultActiveLetter = null,
	onLetterChange,
	bubble = true,
	magnification = 2,
	haptics = true,
	className,
	"aria-label": ariaLabel = "Jump to letter",
	onKeyDown,
	...props
}: LetterIndexProps) {
	const reducedMotion = useReducedMotion() ?? false;
	const { trigger: haptic } = useWebHaptics();

	const isControlled = activeLetterProp !== undefined;
	const [uncontrolled, setUncontrolled] = useState(defaultActiveLetter);
	// While scrubbing, the rail trusts its own letter so a controlled parent
	// that syncs from scroll position can't pull it back mid-drag.
	const [scrubLetter, setScrubLetter] = useState<string | null>(null);
	const [pressed, setPressed] = useState(false);
	const [bubbleY, setBubbleY] = useState(0);
	const [announcement, setAnnouncement] = useState("");
	const [focusIndex, setFocusIndex] = useState<number | null>(null);

	const committed = isControlled ? activeLetterProp : uncontrolled;
	const activeLetter = pressed && scrubLetter ? scrubLetter : committed;

	const isAvailable = useCallback(
		(letter: string) => !sections || typeof sections[letter] === "number",
		[sections],
	);

	const itemRefs = useRef<(HTMLButtonElement | null)[]>([]);
	const lastLetterRef = useRef<string | null>(null);
	const lastJumpAt = useRef(Number.NEGATIVE_INFINITY);
	const lastForeignScrollAt = useRef(Number.NEGATIVE_INFINITY);
	const pressedRef = useRef(false);

	/** Pointer position in rows (0.5 is the centre of the first letter). */
	const pointerRow = useMotionValue(0);
	/** 0 at rest, 1 while the pointer or keyboard focus is on the rail. */
	const engaged = useMotionValue(0);

	useEffect(() => {
		const onScroll = () => {
			const now = performance.now();
			if (pressedRef.current || now - lastJumpAt.current < OWN_SCROLL_MS)
				return;
			lastForeignScrollAt.current = now;
		};
		document.addEventListener("scroll", onScroll, {
			capture: true,
			passive: true,
		});
		return () =>
			document.removeEventListener("scroll", onScroll, { capture: true });
	}, []);

	const rowAt = useCallback(
		(clientY: number) => {
			const first = itemRefs.current[0];
			const last = itemRefs.current[letters.length - 1];
			if (!first || !last) return 0;
			const top = first.getBoundingClientRect().top;
			const height =
				(last.getBoundingClientRect().bottom - top) / letters.length;
			return clamp((clientY - top) / height, 0, letters.length - 0.001);
		},
		[letters.length],
	);

	const nearestAvailable = useCallback(
		(row: number) => {
			const start = Math.floor(row);
			for (let distance = 0; distance < letters.length; distance++) {
				// Check the side the pointer leans toward first.
				const leanUp = row - start < 0.5;
				const candidates = leanUp
					? [start - distance, start + distance]
					: [start + distance, start - distance];
				for (const index of candidates) {
					const letter = letters[index];
					if (letter !== undefined && isAvailable(letter)) return index;
				}
			}
			return -1;
		},
		[letters, isAvailable],
	);

	const jump = useCallback(
		(index: number, source: "pointer" | "keyboard") => {
			const letter = letters[index];
			if (letter === undefined || !isAvailable(letter)) return;
			const item = itemRefs.current[index];
			if (item) setBubbleY(item.offsetTop + item.offsetHeight / 2);
			if (source === "pointer") setScrubLetter(letter);
			if (lastLetterRef.current === letter && source === "pointer") return;
			lastLetterRef.current = letter;
			lastJumpAt.current = performance.now();
			if (!isControlled) setUncontrolled(letter);
			setAnnouncement(`${letter}`);
			if (haptics) void haptic("selection");
			onLetterChange?.(letter, sections?.[letter]);
		},
		[
			letters,
			isAvailable,
			isControlled,
			haptics,
			haptic,
			onLetterChange,
			sections,
		],
	);

	const engage = (row: number) => {
		pointerRow.set(row);
		engaged.set(1);
	};

	const release = () => {
		pressedRef.current = false;
		setPressed(false);
		setScrubLetter(null);
		engaged.set(0);
	};

	const handlePointerDown = (event: ReactPointerEvent<HTMLElement>) => {
		if (!event.isPrimary || event.button !== 0) return;
		// A finger landing while another gesture is still scrolling the list
		// is part of that scroll, so it shouldn't yank the list elsewhere.
		if (performance.now() - lastForeignScrollAt.current < SCROLL_GUARD_MS) {
			return;
		}
		event.preventDefault();
		try {
			event.currentTarget.setPointerCapture(event.pointerId);
		} catch {
			// Synthetic or already released pointers can't be captured.
		}
		pressedRef.current = true;
		setPressed(true);
		lastLetterRef.current = committed ?? null;
		const row = rowAt(event.clientY);
		engage(row);
		jump(nearestAvailable(row), "pointer");
	};

	const handlePointerMove = (event: ReactPointerEvent<HTMLElement>) => {
		if (!event.isPrimary) return;
		const row = rowAt(event.clientY);
		if (pressedRef.current) {
			engage(row);
			jump(nearestAvailable(row), "pointer");
		} else if (event.pointerType === "mouse") {
			// A mouse previews the fisheye on hover; touch only on contact.
			engage(row);
		}
	};

	const handlePointerLeave = () => {
		if (!pressedRef.current && focusIndex === null) engaged.set(0);
	};

	const availableIndexes = letters.flatMap((letter, index) =>
		isAvailable(letter) ? [index] : [],
	);
	const activeIndex = activeLetter ? letters.indexOf(activeLetter) : -1;
	// Roving tab stop: the active letter, else the first available one.
	const tabStop =
		focusIndex ??
		(activeIndex >= 0 && isAvailable(letters[activeIndex] as string)
			? activeIndex
			: (availableIndexes[0] ?? -1));

	const focusItem = (index: number) => {
		itemRefs.current[index]?.focus();
	};

	const handleKeyDown = (event: KeyboardEvent<HTMLElement>) => {
		onKeyDown?.(event);
		if (event.defaultPrevented || availableIndexes.length === 0) return;
		const current = availableIndexes.indexOf(focusIndex ?? tabStop);
		let next: number | undefined;
		if (event.key === "ArrowDown" || event.key === "ArrowRight") {
			next =
				availableIndexes[Math.min(availableIndexes.length - 1, current + 1)];
		} else if (event.key === "ArrowUp" || event.key === "ArrowLeft") {
			next = availableIndexes[Math.max(0, current - 1)];
		} else if (event.key === "Home") {
			next = availableIndexes[0];
		} else if (event.key === "End") {
			next = availableIndexes[availableIndexes.length - 1];
		} else if (
			event.key.length === 1 &&
			!event.altKey &&
			!event.ctrlKey &&
			!event.metaKey
		) {
			const typed = event.key.toLocaleUpperCase();
			const index = letters.findIndex(
				(letter) => letter.toLocaleUpperCase() === typed,
			);
			if (index >= 0 && isAvailable(letters[index] as string)) {
				event.preventDefault();
				focusItem(index);
				jump(index, "keyboard");
			}
			return;
		}
		if (next === undefined) return;
		event.preventDefault();
		focusItem(next);
	};

	const peak = reducedMotion ? 1 : Math.max(1, magnification);
	const showBubble =
		bubble && pressed && activeLetter !== null && activeIndex >= 0;

	return (
		<nav
			data-slot="letter-index"
			aria-label={ariaLabel}
			className={cn(
				"relative z-10 flex w-7 shrink-0 touch-none select-none flex-col items-stretch [-webkit-tap-highlight-color:transparent]",
				className,
			)}
			onPointerDown={handlePointerDown}
			onPointerMove={handlePointerMove}
			onPointerUp={release}
			onPointerCancel={release}
			onLostPointerCapture={() => {
				if (pressedRef.current) release();
			}}
			onPointerLeave={handlePointerLeave}
			onKeyDown={handleKeyDown}
			{...props}
		>
			{letters.map((letter, index) => {
				const available = isAvailable(letter);
				return (
					<button
						key={letter}
						ref={(node) => {
							itemRefs.current[index] = node;
						}}
						type="button"
						data-slot="letter-index-item"
						data-letter={letter}
						data-active={letter === activeLetter ? "" : undefined}
						data-available={available ? "" : undefined}
						aria-label={`Jump to ${letter}`}
						aria-current={letter === activeLetter ? "true" : undefined}
						disabled={!available}
						tabIndex={index === tabStop ? 0 : -1}
						onClick={() => jump(index, "keyboard")}
						onFocus={() => {
							setFocusIndex(index);
							if (!pressedRef.current) engage(index + 0.5);
						}}
						onBlur={(event) => {
							if (
								!event.currentTarget.parentElement?.contains(
									event.relatedTarget as Node | null,
								)
							) {
								setFocusIndex(null);
								if (!pressedRef.current) engaged.set(0);
							}
						}}
						className={cn(
							// Pointer input is handled by the rail so a drag can cross
							// letters, including dimmed ones.
							"pointer-events-none relative flex h-[var(--letter-index-row,1.5rem)] min-h-0 w-full items-center justify-center rounded-md font-semibold text-[length:min(11px,calc(var(--letter-index-row,1.5rem)*0.88))] leading-none outline-none",
							"focus-visible:ring-2 focus-visible:ring-ring/70",
							available
								? "text-muted-foreground data-active:text-foreground"
								: "text-muted-foreground/35",
						)}
					>
						<LetterIndexGlyph
							index={index}
							count={letters.length}
							peak={peak}
							pointerRow={pointerRow}
							engaged={engaged}
							active={letter === activeLetter}
						>
							{letter}
						</LetterIndexGlyph>
					</button>
				);
			})}

			<AnimatePresence>
				{showBubble ? (
					<motion.div
						key="bubble"
						data-slot="letter-index-bubble"
						aria-hidden="true"
						className="pointer-events-none absolute top-0 right-full mr-6 flex size-14 items-center justify-center rounded-full bg-foreground font-semibold text-2xl text-background shadow-lg"
						initial={{
							opacity: 0,
							scale: reducedMotion ? 1 : 0.8,
							y: bubbleY - 28,
						}}
						animate={{ opacity: 1, scale: 1, y: bubbleY - 28 }}
						exit={{ opacity: 0, scale: reducedMotion ? 1 : 0.8 }}
						transition={
							reducedMotion
								? { duration: 0.12, y: { duration: 0 } }
								: {
										opacity: { duration: 0.14 },
										scale: BUBBLE_SPRING,
										y: BUBBLE_SPRING,
									}
						}
					>
						{activeLetter}
					</motion.div>
				) : null}
			</AnimatePresence>

			<span aria-live="polite" className="sr-only">
				{announcement}
			</span>
		</nav>
	);
}

function LetterIndexGlyph({
	index,
	count,
	peak,
	pointerRow,
	engaged,
	active,
	children,
}: {
	index: number;
	count: number;
	peak: number;
	pointerRow: MotionValue<number>;
	engaged: MotionValue<number>;
	active: boolean;
	children: string;
}) {
	const scaleTarget = useTransform(() => {
		const weight = engaged.get();
		if (weight === 0 || peak === 1) return 1;
		const distance = index + 0.5 - pointerRow.get();
		const falloff = Math.exp(
			-(distance * distance) / (2 * FALLOFF_SIGMA * FALLOFF_SIGMA),
		);
		return 1 + (peak - 1) * falloff * weight;
	});
	// Grown letters push their neighbours apart, like a dock: each letter
	// moves by the extra height of everything above it, minus an even share
	// of the total so the rail's ends stay put.
	const spreadTarget = useTransform(() => {
		const weight = engaged.get();
		if (weight === 0 || peak === 1) return 0;
		const pointer = pointerRow.get();
		const extra = (peak - 1) * weight;
		const total = grownRows(count, pointer, extra);
		const absorbed = Math.min(total, MAX_COMPRESSION * count);
		return (
			grownRows(index + 0.5, pointer, extra) -
			(absorbed * (index + 0.5)) / count -
			(total - absorbed) / 2
		);
	});
	// Springs keep their velocity, so touching again mid-settle resumes from
	// the current size rather than snapping back to 1.
	const scale = useSpring(scaleTarget, MAGNIFY_SPRING);
	const spread = useSpring(spreadTarget, MAGNIFY_SPRING);
	const x = useTransform(scale, (value) => (1 - value) * LEAN);
	const y = useTransform(spread, (rows) => `${rows * 100}%`);

	return (
		<motion.span
			data-slot="letter-index-glyph"
			aria-hidden="true"
			className={cn(
				"flex h-full items-center justify-center will-change-transform",
				active && "text-foreground",
			)}
			style={{ scale, x, y }}
		>
			{children}
		</motion.span>
	);
}
