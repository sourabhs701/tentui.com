"use client";

import { useTiks } from "@rexa-developer/tiks/react";
import {
	animate,
	motion,
	useMotionValue,
	useMotionValueEvent,
	useReducedMotion,
	useReducedMotionConfig,
	useSpring,
	useTransform,
} from "motion/react";
import {
	type KeyboardEvent,
	type MouseEvent,
	type PointerEvent,
	useCallback,
	useEffect,
	useId,
	useLayoutEffect,
	useRef,
	useState,
} from "react";
import { useWebHaptics } from "web-haptics/react";
import { cn } from "@/lib/utils";

/** Loupe lift on drag start: scale 0.8 → 1 and up 12px. */
const liftSpring = { type: "spring", stiffness: 420, damping: 28 } as const;
/** The loupe trails the pointer on this spring and settles when it stops. */
const followSpring = { stiffness: 240, damping: 26 } as const;
/** The selection ring slides between swatches. */
const ringSpring = { type: "spring", stiffness: 500, damping: 40 } as const;

/** Px the loupe rises above its resting spot when it lifts. */
const LIFT_PX = 12;
/** Px of mouse travel before a press becomes a drag. */
const MOUSE_SLOP = 3;
/** Px a touch travels before it counts as a scrub or a page scroll. */
const TOUCH_SLOP = 8;
/** Minimum ms between preview haptics. */
const TICK_THROTTLE_MS = 60;
/** Px from a scroll edge where a drag starts scrolling the row. */
const EDGE_ZONE = 36;
/** Fastest edge scroll, in px per frame. */
const EDGE_SPEED = 9;
/** Px above or below the row a release still counts as "on the row". */
const RELEASE_TOLERANCE = 24;
/** Px between the loupe and its label. */
const LABEL_GAP = 8;
/** Most swatches a row renders; extra ones are dropped. */
const MAX_SWATCHES = 24;

const sizes = {
	sm: { swatch: 24, gap: 8, loupe: 48, zoom: 1.75 },
	md: { swatch: 32, gap: 10, loupe: 60, zoom: 1.65 },
	lg: { swatch: 40, gap: 12, loupe: 72, zoom: 1.55 },
} as const;

export type SwatchLoupeSize = keyof typeof sizes;

export interface SwatchLoupeSwatch {
	/** Any CSS colour. Hex values are shown in the loupe label and get automatic light/dark borders. */
	value: string;
	/** Colour name, used as the accessible name and in the loupe. Defaults to `value`. */
	label?: string;
	/** Visible and focusable, but cannot be selected or previewed by a drag. */
	disabled?: boolean;
	/** Override the automatic tone used for the inner border, e.g. for non-hex colours. */
	tone?: "light" | "dark";
}

export interface SwatchLoupeProps {
	/** The colours to pick from, 3 to 24 of them. */
	swatches: SwatchLoupeSwatch[];
	/** Controlled selected value. `null` selects nothing. */
	value?: string | null;
	/** Initial value when uncontrolled. */
	defaultValue?: string | null;
	/** Called when a swatch is picked: on click, key press, or drag release. */
	onValueChange?: (value: string, swatch: SwatchLoupeSwatch) => void;
	/** Called while dragging whenever the previewed swatch changes, and with `null` when the drag ends. */
	onPreviewChange?: (value: string | null) => void;
	/** Accessible name for the group, e.g. "Accent colour". */
	label?: string;
	/** Id of a visible element that names the group. Takes precedence over `label`. */
	"aria-labelledby"?: string;
	size?: SwatchLoupeSize;
	disabled?: boolean;
	/** Play a soft tick when a pick lands. */
	sound?: boolean;
	/** Trigger a selection tick on supported devices as the preview changes. */
	haptics?: boolean;
	/** Submits the value with a native form through a hidden input. */
	name?: string;
	className?: string;
}

type Gesture = {
	pointerId: number;
	touch: boolean;
	startX: number;
	startY: number;
	/** Index of the swatch the press began on, or -1. */
	pressed: number;
	/** Pending until the pointer travels far enough to be a drag. */
	intent: "pending" | "drag";
	/** Last pointer position, re-read when the row auto-scrolls. */
	clientX: number;
	clientY: number;
};

function clamp(value: number, min: number, max: number) {
	return Math.min(Math.max(value, min), max);
}

/** Parses #rgb / #rrggbb (with optional alpha) to 0-255 channels. */
function parseHex(value: string) {
	const match = /^#([\da-f]{3,4}|[\da-f]{6}|[\da-f]{8})$/i.exec(value.trim());
	if (!match) return null;
	let hex = match[1] ?? "";
	if (hex.length <= 4) {
		hex = hex
			.split("")
			.map((char) => char + char)
			.join("");
	}
	return [0, 2, 4].map((start) =>
		Number.parseInt(hex.slice(start, start + 2), 16),
	) as [number, number, number];
}

/** Relative luminance (WCAG) of a hex colour, or null for other formats. */
function luminanceOf(value: string) {
	const rgb = parseHex(value);
	if (!rgb) return null;
	const [r, g, b] = rgb.map((channel) => {
		const c = channel / 255;
		return c <= 0.03928 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4;
	}) as [number, number, number];
	return 0.2126 * r + 0.7152 * g + 0.0722 * b;
}

function toneOf(swatch: SwatchLoupeSwatch): "light" | "dark" | "mid" {
	if (swatch.tone) return swatch.tone;
	const luminance = luminanceOf(swatch.value);
	if (luminance === null) return "mid";
	if (luminance > 0.72) return "light";
	if (luminance < 0.035) return "dark";
	return "mid";
}

function formatValue(value: string) {
	return parseHex(value) ? value.toUpperCase() : value;
}

function nameOf(swatch: SwatchLoupeSwatch) {
	return swatch.label ?? formatValue(swatch.value);
}

// Light swatches get a visible inner border on light surfaces, dark ones on dark surfaces.
const toneClass = {
	light:
		"shadow-[inset_0_0_0_1px_rgb(0_0_0/0.16)] dark:shadow-[inset_0_0_0_1px_rgb(0_0_0/0.22)]",
	dark: "shadow-[inset_0_0_0_1px_rgb(0_0_0/0.06)] dark:shadow-[inset_0_0_0_1px_rgb(255_255_255/0.2)]",
	mid: "shadow-[inset_0_0_0_1px_rgb(0_0_0/0.08)] dark:shadow-[inset_0_0_0_1px_rgb(255_255_255/0.08)]",
} as const;

export function SwatchLoupe({
	swatches: swatchesProp,
	value: valueProp,
	defaultValue = null,
	onValueChange,
	onPreviewChange,
	label = "Colour",
	"aria-labelledby": labelledBy,
	size = "md",
	disabled = false,
	sound = true,
	haptics = true,
	name,
	className,
}: SwatchLoupeProps) {
	const swatches = swatchesProp.slice(0, MAX_SWATCHES);
	const metrics = sizes[size];
	const groupId = useId();

	const controlled = valueProp !== undefined;
	const [internalValue, setInternalValue] = useState<string | null>(
		defaultValue,
	);
	const value = controlled ? valueProp : internalValue;
	const selectedIndex = swatches.findIndex((swatch) => swatch.value === value);

	const [preview, setPreview] = useState<number | null>(null);
	const [dragging, setDragging] = useState(false);
	const [outside, setOutside] = useState(false);
	const [flipped, setFlipped] = useState(false);
	const [focusIndex, setFocusIndex] = useState<number | null>(null);
	const [announcement, setAnnouncement] = useState("");
	const [overflow, setOverflow] = useState({ start: false, end: false });
	const [rowSize, setRowSize] = useState({ width: 0, height: 0 });

	const prefersReducedMotion = useReducedMotion();
	const configReducedMotion = useReducedMotionConfig();
	const reduceMotion = Boolean(prefersReducedMotion || configReducedMotion);

	const { trigger: haptic } = useWebHaptics();
	const { pop: playPop } = useTiks({
		theme: "soft",
		volume: 0.5,
		// Sound stays on under reduced motion; only movement is reduced.
		respectReducedMotion: false,
	});

	const rootRef = useRef<HTMLDivElement>(null);
	const scrollerRef = useRef<HTMLDivElement>(null);
	const rowRef = useRef<HTMLDivElement>(null);
	const labelRef = useRef<HTMLDivElement>(null);
	const swatchRefs = useRef<(HTMLSpanElement | null)[]>([]);
	const gestureRef = useRef<Gesture | null>(null);
	const previewRef = useRef<number | null>(null);
	const lastTickRef = useRef(Number.NEGATIVE_INFINITY);
	const frameRef = useRef<number | null>(null);
	const valueRef = useRef(value);

	useLayoutEffect(() => {
		valueRef.current = value;
	});

	// Loupe centre, in px from the root's left edge, plus the row's scroll offset.
	const targetX = useMotionValue(0);
	const loupeX = useSpring(targetX, followSpring);
	const scrollLeft = useMotionValue(0);
	const rowOffset = useMotionValue(0);
	const rowCenterY = useMotionValue(0);
	const lift = useMotionValue(0);
	const visibility = useMotionValue(0);

	const loupeScale = useTransform(lift, [0, 1], [0.8, 1]);
	// At rest the loupe's bottom sits just above the swatch; lifting raises it 12px more.
	const loupeY = useTransform(
		lift,
		[0, 1],
		[
			-(metrics.swatch / 2 + metrics.loupe + 2),
			-(metrics.swatch / 2 + metrics.loupe + 2 + LIFT_PX),
		],
	);
	// Inside the loupe, the row is drawn `zoom`x larger, centred on what sits under the loupe.
	const lensX = useTransform(
		[loupeX, scrollLeft, rowOffset],
		([x, scroll, offset]) =>
			metrics.loupe / 2 -
			((x as number) - (offset as number) + (scroll as number)) * metrics.zoom,
	);
	const lensY = useTransform(
		rowCenterY,
		(center) => metrics.loupe / 2 - center * metrics.zoom,
	);

	const measure = useCallback(() => {
		const root = rootRef.current;
		const scroller = scrollerRef.current;
		const row = rowRef.current;
		if (!root || !scroller || !row) return;
		// Capture scenes and docs may zoom the component; work in its own px.
		const rootRect = root.getBoundingClientRect();
		const scale = rootRect.width / root.offsetWidth || 1;
		const scrollerRect = scroller.getBoundingClientRect();
		rowOffset.set((scrollerRect.left - rootRect.left) / scale);
		rowCenterY.set(row.offsetHeight / 2);
		const width = row.offsetWidth;
		const height = row.offsetHeight;
		setRowSize((prev) =>
			prev.width === width && prev.height === height ? prev : { width, height },
		);
		scrollLeft.set(scroller.scrollLeft);
		const maxScroll = scroller.scrollWidth - scroller.clientWidth;
		const start = scroller.scrollLeft > 1;
		const end = scroller.scrollLeft < maxScroll - 1;
		setOverflow((prev) =>
			prev.start === start && prev.end === end ? prev : { start, end },
		);
	}, [rowCenterY, rowOffset, scrollLeft]);

	useLayoutEffect(() => {
		measure();
		const root = rootRef.current;
		const row = rowRef.current;
		if (!root || !row || typeof ResizeObserver === "undefined") return;
		const observer = new ResizeObserver(measure);
		observer.observe(root);
		observer.observe(row);
		return () => observer.disconnect();
	}, [measure]);

	// A long row opens with the selected swatch in view.
	// biome-ignore lint/correctness/useExhaustiveDependencies: only on mount
	useLayoutEffect(() => {
		const scroller = scrollerRef.current;
		const node = selectedIndex >= 0 ? swatchRefs.current[selectedIndex] : null;
		if (!scroller || !node || scroller.scrollWidth <= scroller.clientWidth) {
			return;
		}
		const box = scroller.getBoundingClientRect();
		const scale = box.width / scroller.offsetWidth || 1;
		const rect = node.getBoundingClientRect();
		const center =
			(rect.left + rect.width / 2 - box.left) / scale + scroller.scrollLeft;
		scroller.scrollLeft = center - scroller.clientWidth / 2;
		measure();
	}, []);

	/** Converts a viewport x to the root's own px (handles CSS zoom/scale). */
	const toLocalX = (clientX: number) => {
		const root = rootRef.current;
		if (!root) return 0;
		const rect = root.getBoundingClientRect();
		const scale = rect.width / root.offsetWidth || 1;
		return (clientX - rect.left) / scale;
	};

	/** Local x of a swatch's centre. */
	const swatchCenter = (index: number) => {
		const node = swatchRefs.current[index];
		if (!node) return 0;
		const rect = node.getBoundingClientRect();
		return toLocalX(rect.left + rect.width / 2);
	};

	/** The enabled swatch whose centre is nearest `clientX`. */
	const nearestEnabled = (clientX: number) => {
		let best = -1;
		let bestDistance = Number.POSITIVE_INFINITY;
		swatches.forEach((swatch, index) => {
			if (swatch.disabled) return;
			const node = swatchRefs.current[index];
			if (!node) return;
			const rect = node.getBoundingClientRect();
			const distance = Math.abs(rect.left + rect.width / 2 - clientX);
			if (distance < bestDistance) {
				bestDistance = distance;
				best = index;
			}
		});
		return best === -1 ? null : best;
	};

	const isOnRow = (clientX: number, clientY: number) => {
		const scroller = scrollerRef.current;
		if (!scroller) return false;
		const rect = scroller.getBoundingClientRect();
		return (
			clientX >= rect.left &&
			clientX <= rect.right &&
			clientY >= rect.top - RELEASE_TOLERANCE &&
			clientY <= rect.bottom + RELEASE_TOLERANCE
		);
	};

	/**
	 * Keeps the loupe centre over the visible part of the row, and the whole
	 * loupe inside the root so it never pokes past a narrow screen's edge.
	 */
	const clampToRow = (x: number) => {
		const scroller = scrollerRef.current;
		const root = rootRef.current;
		if (!scroller || !root) return x;
		const start = rowOffset.get();
		const half = metrics.loupe / 2;
		const min = Math.max(start, half);
		const max = Math.min(start + scroller.clientWidth, root.offsetWidth - half);
		return max < min ? x : clamp(x, min, max);
	};

	const updateFlip = (x: number) => {
		const root = rootRef.current;
		const chip = labelRef.current;
		if (!root || !chip) return;
		const room = root.offsetWidth - (x + metrics.loupe / 2 + LABEL_GAP);
		const roomBefore = x - metrics.loupe / 2 - LABEL_GAP;
		const next = room < chip.offsetWidth && roomBefore > room;
		setFlipped((prev) => (prev === next ? prev : next));
	};

	useMotionValueEvent(loupeX, "change", updateFlip);

	const setPreviewIndex = (index: number | null) => {
		if (previewRef.current === index) return;
		previewRef.current = index;
		setPreview(index);
		onPreviewChange?.(index === null ? null : (swatches[index]?.value ?? null));
		if (index === null || !haptics) return;
		const now = performance.now();
		if (now - lastTickRef.current < TICK_THROTTLE_MS) return;
		lastTickRef.current = now;
		void haptic("selection");
	};

	const commit = (index: number) => {
		const swatch = swatches[index];
		if (!swatch || swatch.disabled || disabled) return;
		if (swatch.value === valueRef.current) return;
		valueRef.current = swatch.value;
		if (!controlled) setInternalValue(swatch.value);
		onValueChange?.(swatch.value, swatch);
		setAnnouncement(`${nameOf(swatch)} selected`);
		if (sound) playPop();
	};

	const showLoupe = (clientX: number) => {
		const x = clampToRow(toLocalX(clientX));
		// A loupe still settling from the last drag retargets from where it is.
		if (visibility.get() < 0.05 || reduceMotion) loupeX.jump(x);
		targetX.set(x);
		if (reduceMotion) {
			lift.jump(1);
			visibility.jump(1);
			return;
		}
		animate(lift, 1, liftSpring);
		animate(visibility, 1, { duration: 0.12, ease: "easeOut" });
	};

	const hideLoupe = (settleOn: number | null) => {
		if (settleOn !== null) targetX.set(swatchCenter(settleOn));
		if (reduceMotion) {
			lift.jump(0);
			visibility.jump(0);
			return;
		}
		animate(lift, 0, liftSpring);
		animate(visibility, 0, { duration: 0.16, ease: "easeIn", delay: 0.06 });
	};

	const stopEdgeScroll = () => {
		if (frameRef.current !== null) cancelAnimationFrame(frameRef.current);
		frameRef.current = null;
	};

	const track = (clientX: number, clientY: number) => {
		const onRow = isOnRow(clientX, clientY);
		setOutside(!onRow);
		targetX.set(clampToRow(toLocalX(clientX)));
		if (reduceMotion) loupeX.jump(targetX.get());
		setPreviewIndex(onRow ? nearestEnabled(clientX) : null);
	};

	// While dragging near either end of an overflowing row, scroll it and keep tracking.
	const edgeScroll = () => {
		frameRef.current = null;
		const gesture = gestureRef.current;
		const scroller = scrollerRef.current;
		if (gesture?.intent !== "drag" || !scroller) return;
		const rect = scroller.getBoundingClientRect();
		const fromStart = gesture.clientX - rect.left;
		const fromEnd = rect.right - gesture.clientX;
		let delta = 0;
		if (fromStart < EDGE_ZONE)
			delta = -(1 - Math.max(fromStart, 0) / EDGE_ZONE);
		else if (fromEnd < EDGE_ZONE) delta = 1 - Math.max(fromEnd, 0) / EDGE_ZONE;
		if (delta !== 0) {
			const before = scroller.scrollLeft;
			scroller.scrollLeft = before + delta * EDGE_SPEED;
			if (scroller.scrollLeft !== before) {
				measure();
				track(gesture.clientX, gesture.clientY);
			}
		}
		frameRef.current = requestAnimationFrame(edgeScroll);
	};

	const startDrag = (gesture: Gesture, target: HTMLElement) => {
		gesture.intent = "drag";
		try {
			if (!target.hasPointerCapture(gesture.pointerId)) {
				target.setPointerCapture(gesture.pointerId);
			}
		} catch {
			// Synthetic pointers (tests, capture scenes) have nothing to capture.
		}
		setDragging(true);
		showLoupe(gesture.clientX);
		track(gesture.clientX, gesture.clientY);
		stopEdgeScroll();
		frameRef.current = requestAnimationFrame(edgeScroll);
	};

	const endGesture = (commitPreview: boolean) => {
		const gesture = gestureRef.current;
		gestureRef.current = null;
		stopEdgeScroll();
		if (gesture?.intent !== "drag") return;
		const landed = commitPreview ? previewRef.current : null;
		if (landed !== null) commit(landed);
		// A landed pick drops the loupe into its swatch; a cancel fades it in place.
		hideLoupe(landed);
		setPreviewIndex(null);
		setDragging(false);
		setOutside(false);
		if (landed !== null) {
			setFocusIndex(landed);
			swatchRefs.current[landed]?.focus({ preventScroll: true });
		}
	};

	const indexFromTarget = (target: EventTarget | null) => {
		const node = (target as HTMLElement | null)?.closest<HTMLElement>(
			"[data-swatch-index]",
		);
		return node ? Number(node.dataset.swatchIndex) : -1;
	};

	const handlePointerDown = (event: PointerEvent<HTMLDivElement>) => {
		if (disabled || gestureRef.current) return;
		if (event.pointerType === "mouse" && event.button !== 0) return;
		gestureRef.current = {
			pointerId: event.pointerId,
			touch: event.pointerType === "touch",
			startX: event.clientX,
			startY: event.clientY,
			pressed: indexFromTarget(event.target),
			intent: "pending",
			clientX: event.clientX,
			clientY: event.clientY,
		};
	};

	const handlePointerMove = (event: PointerEvent<HTMLDivElement>) => {
		const gesture = gestureRef.current;
		if (!gesture || event.pointerId !== gesture.pointerId) return;
		gesture.clientX = event.clientX;
		gesture.clientY = event.clientY;
		if (gesture.intent === "pending") {
			const dx = event.clientX - gesture.startX;
			const dy = event.clientY - gesture.startY;
			const slop = gesture.touch ? TOUCH_SLOP : MOUSE_SLOP;
			// A vertical touch swipe belongs to the page.
			if (gesture.touch && Math.abs(dy) > slop && Math.abs(dy) > Math.abs(dx)) {
				gestureRef.current = null;
				return;
			}
			if (Math.hypot(dx, dy) <= slop) return;
			startDrag(gesture, event.currentTarget);
			return;
		}
		track(event.clientX, event.clientY);
	};

	const handlePointerUp = (event: PointerEvent<HTMLDivElement>) => {
		const gesture = gestureRef.current;
		if (!gesture || event.pointerId !== gesture.pointerId) return;
		if (gesture.intent === "drag") {
			endGesture(isOnRow(event.clientX, event.clientY));
			return;
		}
		gestureRef.current = null;
		// A plain click or tap: pick what was pressed.
		const index = indexFromTarget(event.target);
		if (index < 0 || index !== gesture.pressed) return;
		setFocusIndex(index);
		swatchRefs.current[index]?.focus({ preventScroll: true });
		commit(index);
	};

	const handlePointerCancel = (event: PointerEvent<HTMLDivElement>) => {
		const gesture = gestureRef.current;
		if (!gesture || event.pointerId !== gesture.pointerId) return;
		// The browser took over, so the drag never landed.
		endGesture(false);
	};

	const handleKeyDown = (event: KeyboardEvent<HTMLDivElement>) => {
		if (disabled) return;
		if (event.key === "Escape" && gestureRef.current?.intent === "drag") {
			event.preventDefault();
			endGesture(false);
			return;
		}
		if (gestureRef.current) return;
		const count = swatches.length;
		if (count === 0) return;
		const current = indexFromTarget(event.target);
		const from = current >= 0 ? current : Math.max(selectedIndex, 0);
		const rtl = rootRef.current
			? getComputedStyle(rootRef.current).direction === "rtl"
			: false;
		const forward = rtl ? -1 : 1;
		let next: number;
		switch (event.key) {
			case "ArrowRight":
				next = from + forward;
				break;
			case "ArrowLeft":
				next = from - forward;
				break;
			case "ArrowDown":
				next = from + 1;
				break;
			case "ArrowUp":
				next = from - 1;
				break;
			case "Home":
				next = 0;
				break;
			case "End":
				next = count - 1;
				break;
			case " ":
			case "Enter":
				event.preventDefault();
				if (current >= 0) commit(current);
				return;
			default:
				return;
		}
		event.preventDefault();
		// Arrows wrap at the ends; disabled swatches take focus but not the selection.
		next = (next + count) % count;
		setFocusIndex(next);
		swatchRefs.current[next]?.focus();
		commit(next);
	};

	// Screen readers activate radios with a click of detail 0.
	const handleClick = (index: number, event: MouseEvent<HTMLSpanElement>) => {
		if (event.detail !== 0) return;
		commit(index);
	};

	// Disabling mid-drag drops it.
	useEffect(() => {
		if (disabled && gestureRef.current) endGesture(false);
	});

	useEffect(
		() => () => {
			if (frameRef.current !== null) cancelAnimationFrame(frameRef.current);
		},
		[],
	);

	// Keep the focused or selected swatch in view when it changes from the keyboard.
	useEffect(() => {
		if (focusIndex === null) return;
		swatchRefs.current[focusIndex]?.scrollIntoView({
			block: "nearest",
			inline: "nearest",
			behavior: reduceMotion ? "auto" : "smooth",
		});
	}, [focusIndex, reduceMotion]);

	const firstEnabled = swatches.findIndex((swatch) => !swatch.disabled);
	const tabStop =
		focusIndex !== null && focusIndex < swatches.length
			? focusIndex
			: selectedIndex >= 0
				? selectedIndex
				: Math.max(firstEnabled, 0);

	const shown = preview ?? (dragging ? null : selectedIndex);
	const shownSwatch = shown !== null && shown >= 0 ? swatches[shown] : null;
	const swatchStyle = { width: metrics.swatch, height: metrics.swatch };

	const renderLensRow = () => (
		<div
			className="absolute top-0 left-0 flex origin-top-left items-center"
			style={{ gap: metrics.gap, paddingInline: 10, height: "100%" }}
		>
			{swatches.map((swatch, index) => (
				<span
					key={index}
					className={cn(
						"block shrink-0 rounded-full",
						toneClass[toneOf(swatch)],
						swatch.disabled && "opacity-35",
					)}
					style={{ ...swatchStyle, backgroundColor: swatch.value }}
				/>
			))}
		</div>
	);

	return (
		<div
			ref={rootRef}
			data-slot="swatch-loupe"
			data-state={dragging ? "dragging" : "idle"}
			data-size={size}
			data-disabled={disabled || undefined}
			className={cn(
				"relative w-full max-w-full data-disabled:cursor-not-allowed data-disabled:opacity-50",
				className,
			)}
		>
			<motion.div
				ref={scrollerRef}
				layoutScroll
				role="radiogroup"
				aria-label={labelledBy ? undefined : label}
				aria-labelledby={labelledBy}
				aria-disabled={disabled || undefined}
				data-slot="swatch-loupe-row"
				onScroll={measure}
				onPointerDown={handlePointerDown}
				onPointerMove={handlePointerMove}
				onPointerUp={handlePointerUp}
				onPointerCancel={handlePointerCancel}
				onKeyDown={handleKeyDown}
				onContextMenu={(event) => event.preventDefault()}
				className={cn(
					"overflow-x-auto overflow-y-hidden overscroll-x-contain [scrollbar-width:none] [&::-webkit-scrollbar]:hidden",
					"touch-pan-y select-none [-webkit-tap-highlight-color:transparent] [-webkit-touch-callout:none]",
					overflow.start &&
						overflow.end &&
						"[mask-image:linear-gradient(to_right,transparent,black_20px,black_calc(100%-20px),transparent)]",
					overflow.start &&
						!overflow.end &&
						"[mask-image:linear-gradient(to_right,transparent,black_20px)]",
					!overflow.start &&
						overflow.end &&
						"[mask-image:linear-gradient(to_right,black_calc(100%-20px),transparent)]",
					!disabled && (dragging ? "cursor-grabbing" : "cursor-pointer"),
				)}
			>
				<div
					ref={rowRef}
					data-slot="swatch-loupe-swatches"
					className="flex w-max items-center py-2.5"
					style={{ gap: metrics.gap, paddingInline: 10 }}
				>
					{swatches.map((swatch, index) => {
						const checked = index === selectedIndex;
						const previewed = preview === index;
						const swatchName = nameOf(swatch);
						return (
							<span
								key={index}
								ref={(node) => {
									swatchRefs.current[index] = node;
								}}
								role="radio"
								aria-checked={checked}
								aria-label={swatchName}
								aria-disabled={swatch.disabled || disabled || undefined}
								tabIndex={!disabled && index === tabStop ? 0 : -1}
								data-slot="swatch-loupe-swatch"
								data-swatch-index={index}
								data-value={swatch.value}
								data-tone={toneOf(swatch)}
								data-state={checked ? "checked" : "unchecked"}
								data-previewed={previewed || undefined}
								data-disabled={swatch.disabled || undefined}
								onClick={(event) => handleClick(index, event)}
								onFocus={() => setFocusIndex(index)}
								className={cn(
									"relative block shrink-0 rounded-full outline-none",
									"focus-visible:outline-2 focus-visible:outline-ring focus-visible:outline-solid focus-visible:outline-offset-[5px]",
									!reduceMotion && "transition-transform duration-150 ease-out",
									previewed && "-translate-y-0.5 scale-110",
									swatch.disabled && "cursor-not-allowed",
								)}
								style={swatchStyle}
							>
								<span
									aria-hidden
									className={cn(
										"absolute inset-0 rounded-full",
										toneClass[toneOf(swatch)],
										swatch.disabled && "opacity-35",
									)}
									style={{ backgroundColor: swatch.value }}
								/>
								{swatch.disabled ? (
									<span
										aria-hidden
										className="absolute inset-x-[-2px] top-1/2 h-[1.5px] -translate-y-1/2 -rotate-45 rounded-full bg-foreground/45"
									/>
								) : null}
								{checked ? (
									<motion.span
										aria-hidden
										layoutId={`${groupId}-ring`}
										data-slot="swatch-loupe-ring"
										transition={reduceMotion ? { duration: 0 } : ringSpring}
										className="pointer-events-none absolute -inset-[4px] rounded-full border-2 border-foreground"
									/>
								) : null}
							</span>
						);
					})}
				</div>
			</motion.div>

			<motion.div
				aria-hidden
				data-slot="swatch-loupe-loupe"
				data-outside={outside || undefined}
				className="pointer-events-none absolute top-0 left-0 z-10"
				style={{
					x: loupeX,
					y: rowCenterY,
					opacity: visibility,
				}}
			>
				<motion.div
					className="relative w-0"
					style={{
						y: loupeY,
						scale: loupeScale,
						originX: 0,
						originY: 1,
						height: metrics.loupe,
					}}
				>
					<div
						className={cn(
							"absolute top-0 overflow-hidden rounded-full bg-background shadow-[0_10px_28px_-6px_rgb(0_0_0/0.35),0_0_0_1px_rgb(0_0_0/0.08)] ring-[3px] ring-background transition-opacity duration-150 dark:shadow-[0_10px_28px_-6px_rgb(0_0_0/0.7),0_0_0_1px_rgb(255_255_255/0.12)]",
							outside && "opacity-45",
						)}
						style={{
							width: metrics.loupe,
							height: metrics.loupe,
							left: -metrics.loupe / 2,
						}}
					>
						<motion.div
							className="absolute top-0 left-0"
							style={{
								x: lensX,
								y: lensY,
								scale: metrics.zoom,
								originX: 0,
								originY: 0,
								width: rowSize.width,
								height: rowSize.height,
							}}
						>
							{renderLensRow()}
						</motion.div>
						{/* Glass: a soft top highlight and a centre crosshair. */}
						<span className="absolute inset-0 rounded-full bg-[radial-gradient(120%_80%_at_30%_0%,rgb(255_255_255/0.35),transparent_55%)]" />
						<span className="absolute top-1/2 left-1/2 size-1.5 -translate-x-1/2 -translate-y-1/2 rounded-full bg-white shadow-[0_0_0_1px_rgb(0_0_0/0.35)]" />
					</div>
					<motion.div
						ref={labelRef}
						data-slot="swatch-loupe-label"
						data-side={flipped ? "start" : "end"}
						initial={false}
						animate={{
							x: flipped ? "-100%" : "0%",
							left: flipped
								? -(metrics.loupe / 2 + LABEL_GAP)
								: metrics.loupe / 2 + LABEL_GAP,
						}}
						transition={reduceMotion ? { duration: 0 } : liftSpring}
						className="absolute top-1/2 flex -translate-y-1/2 flex-col whitespace-nowrap rounded-lg border border-border/70 bg-popover/95 px-2 py-1 text-popover-foreground shadow-md backdrop-blur-sm"
					>
						<span className="font-medium text-[11.5px] leading-tight">
							{outside
								? "Release to cancel"
								: shownSwatch
									? nameOf(shownSwatch)
									: "\u00A0"}
						</span>
						<span className="font-mono text-[10.5px] text-muted-foreground uppercase tabular-nums leading-tight">
							{outside
								? "Keeps current"
								: shownSwatch
									? formatValue(shownSwatch.value)
									: "\u00A0"}
						</span>
					</motion.div>
				</motion.div>
			</motion.div>

			<span aria-live="polite" className="sr-only">
				{announcement}
			</span>
			{name ? (
				<input
					type="hidden"
					name={name}
					value={value ?? ""}
					disabled={disabled}
				/>
			) : null}
		</div>
	);
}

export default SwatchLoupe;
