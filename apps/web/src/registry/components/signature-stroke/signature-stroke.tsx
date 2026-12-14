"use client";

import { CheckIcon, EraserIcon, Undo2Icon } from "lucide-react";
import { AnimatePresence, motion, useReducedMotion } from "motion/react";
import {
	type ComponentProps,
	type KeyboardEvent as ReactKeyboardEvent,
	type PointerEvent as ReactPointerEvent,
	type Ref,
	useCallback,
	useEffect,
	useId,
	useImperativeHandle,
	useLayoutEffect,
	useRef,
	useState,
} from "react";
import { useWebHaptics } from "web-haptics/react";
import { cn } from "@/lib/utils";

/** A settled ink point. `x` and `y` are in pad widths, so ink scales with the pad. */
type InkPoint = { x: number; y: number; w: number };
type Sample = { x: number; y: number; pressure: number };

/** The stroke under the pen, in CSS pixels until it settles. */
type LiveStroke = {
	pointerId: number;
	pen: boolean;
	points: InkPoint[];
	/** Raw pointer samples since the last frame. */
	pending: Sample[];
	target: Sample;
	/** The nib: trails the pointer through the smoothing filter. */
	tip: { x: number; y: number };
	last: { x: number; y: number; w: number };
	/** Time since the last point was laid down, in ms. */
	elapsed: number;
	velocity: number;
	time: number;
	released: boolean;
	/** 1 while the ink is wet, easing to 0 as it settles. */
	wet: number;
	settleStart: number | null;
};

type Size = { width: number; height: number; scale: number };

export type SignatureStrokeMode = "draw" | "type";

export type SignatureStrokeHandle = {
	/** Fades the ink out and resets the pad. */
	clear: () => void;
	/** Removes the last stroke. */
	undo: () => void;
	/** The signature as a transparent PNG data URL, or `null` when empty. */
	toDataURL: () => string | null;
	isEmpty: () => boolean;
};

export type SignatureStrokeProps = Omit<
	ComponentProps<"div">,
	"ref" | "children" | "defaultValue" | "onChange"
> & {
	ref?: Ref<SignatureStrokeHandle>;
	/** The signature as a PNG data URL. Pass `null` to clear a controlled pad. */
	value?: string | null;
	/** Initial signature for an uncontrolled pad. */
	defaultValue?: string | null;
	/** Called with a PNG data URL after every stroke, undo, clear, or typed change. */
	onValueChange?: (value: string | null) => void;
	/** Called with a transparent PNG data URL when the user confirms. */
	onConfirm?: (dataUrl: string) => void;
	/** Called after the pad is cleared. */
	onClear?: () => void;
	/** Any CSS color. `currentColor` follows the theme foreground. */
	penColor?: string;
	/** Stroke width in px at full speed. */
	minWidth?: number;
	/** Stroke width in px when the pen is slow or pressed hard. */
	maxWidth?: number;
	/** How far the ink trails the pointer, as a time constant in ms. `0` turns it off. */
	smoothing?: number;
	/** Adds a Draw / Type switch so keyboard users can type their name instead. */
	fallbackInput?: boolean;
	/** Font stack for typed signatures. Use a loaded font for consistent output. */
	fallbackFont?: string;
	/** Initial method when `fallbackInput` is on. */
	defaultMode?: SignatureStrokeMode;
	/** Text shown on the empty pad. */
	placeholder?: string;
	/** Accessible name of the pad. */
	label?: string;
	confirmLabel?: string;
	confirmedLabel?: string;
	/** Light haptic on confirm, on supported devices. */
	haptics?: boolean;
	disabled?: boolean;
};

/** Where the signing line sits, as a fraction of the pad height. */
const BASELINE = 0.7;
const MIN_STEP = 0.75;
const POOL_LENGTH = 20;
const SETTLE_MS = 180;
const CLEAR_MS = 300;
const MAX_SCALE = 4;
const EASE_OUT = "cubic-bezier(0.23, 1, 0.32, 1)";
const DEFAULT_FONT =
	'"Snell Roundhand", "Segoe Script", "Bradley Hand", "Brush Script MT", cursive';

const clamp = (value: number, min: number, max: number) =>
	Math.min(Math.max(value, min), max);
const easeOutCubic = (t: number) => 1 - (1 - t) ** 3;

/**
 * Strokes a run of points as quadratic curves through their midpoints, one
 * segment at a time so each can take its own width. Round caps hide the joins.
 */
function drawInk(
	ctx: CanvasRenderingContext2D,
	points: InkPoint[],
	unit: number,
	widthAt: (index: number) => number,
) {
	const count = points.length;
	if (count === 0) return;
	if (count === 1) {
		ctx.beginPath();
		ctx.arc(
			points[0].x * unit,
			points[0].y * unit,
			widthAt(0) / 2,
			0,
			Math.PI * 2,
		);
		ctx.fill();
		return;
	}
	let fromX = points[0].x * unit;
	let fromY = points[0].y * unit;
	for (let i = 1; i < count; i++) {
		const cx = points[i].x * unit;
		const cy = points[i].y * unit;
		ctx.beginPath();
		ctx.moveTo(fromX, fromY);
		if (i < count - 1) {
			const mx = (cx + points[i + 1].x * unit) / 2;
			const my = (cy + points[i + 1].y * unit) / 2;
			ctx.quadraticCurveTo(cx, cy, mx, my);
			fromX = mx;
			fromY = my;
		} else {
			ctx.lineTo(cx, cy);
		}
		ctx.lineWidth = widthAt(i);
		ctx.stroke();
	}
}

function typedFontSize(
	ctx: CanvasRenderingContext2D,
	text: string,
	font: string,
	size: Size,
) {
	const ideal = size.height * 0.36;
	ctx.font = `${ideal}px ${font}`;
	const width = ctx.measureText(text).width;
	const room = size.width * 0.84;
	return width > room ? (ideal * room) / width : ideal;
}

function prepare(ctx: CanvasRenderingContext2D, scale: number, color: string) {
	ctx.setTransform(scale, 0, 0, scale, 0, 0);
	ctx.fillStyle = color;
	ctx.strokeStyle = color;
	ctx.lineCap = "round";
	ctx.lineJoin = "round";
}

export function SignatureStroke({
	ref,
	value,
	defaultValue = null,
	onValueChange,
	onConfirm,
	onClear,
	penColor = "currentColor",
	minWidth = 1,
	maxWidth = 4,
	smoothing = 16,
	fallbackInput = false,
	fallbackFont = DEFAULT_FONT,
	defaultMode = "draw",
	placeholder = "Sign here",
	label = "Signature pad",
	confirmLabel = "Confirm",
	confirmedLabel = "Signed",
	haptics = true,
	disabled = false,
	className,
	...props
}: SignatureStrokeProps) {
	const reducedMotion = useReducedMotion() ?? false;
	const { trigger: haptic } = useWebHaptics();
	const descriptionId = useId();

	const padRef = useRef<HTMLDivElement>(null);
	const canvasRef = useRef<HTMLCanvasElement>(null);
	const settledRef = useRef<HTMLCanvasElement | null>(null);
	const sizeRef = useRef<Size>({ width: 0, height: 0, scale: 1 });
	const colorRef = useRef("#000");
	const strokesRef = useRef<InkPoint[][]>([]);
	const baseRef = useRef<HTMLImageElement | null>(null);
	const liveRef = useRef<LiveStroke | null>(null);
	const frameRef = useRef(0);
	const clearingRef = useRef<{ animation: Animation; reset: () => void }>(null);
	const lastEmittedRef = useRef<string | null | undefined>(undefined);

	const [mode, setMode] = useState<SignatureStrokeMode>(
		fallbackInput ? defaultMode : "draw",
	);
	const [typedName, setTypedName] = useState("");
	const [inkCount, setInkCount] = useState(0);
	const [penDown, setPenDown] = useState(false);
	const [confirmed, setConfirmed] = useState(false);
	const [announcement, setAnnouncement] = useState("");

	const activeMode = fallbackInput ? mode : "draw";
	const isEmpty =
		activeMode === "type"
			? typedName.trim() === ""
			: inkCount === 0 && !penDown;

	// Everything the canvas code reads lives in one ref, so the pointer
	// handlers and the frame loop never see stale props.
	const latest = useRef({
		mode: activeMode,
		typedName,
		minWidth,
		maxWidth,
		smoothing,
		fallbackFont,
		reducedMotion,
		onValueChange,
		onClear,
	});
	useLayoutEffect(() => {
		latest.current = {
			mode: activeMode,
			typedName,
			minWidth,
			maxWidth,
			smoothing,
			fallbackFont,
			reducedMotion,
			onValueChange,
			onClear,
		};
	});

	/** Settled ink, or the typed name in type mode. */
	const drawSettled = useCallback(
		(ctx: CanvasRenderingContext2D, size: Size) => {
			const { mode, typedName, fallbackFont } = latest.current;
			const { width, height } = size;
			if (mode === "type") {
				const text = typedName.trim();
				if (!text) return;
				ctx.font = `${typedFontSize(ctx, text, fallbackFont, size)}px ${fallbackFont}`;
				ctx.textAlign = "center";
				ctx.textBaseline = "alphabetic";
				ctx.fillText(text, width / 2, height * (BASELINE - 0.02));
				return;
			}
			if (baseRef.current) ctx.drawImage(baseRef.current, 0, 0, width, height);
			for (const stroke of strokesRef.current) {
				drawInk(ctx, stroke, width, (i) => stroke[i].w);
			}
		},
		[],
	);

	/**
	 * The stroke under the pen. While wet, ink pools toward the nib and the
	 * whole stroke sits a touch heavier; both ease away as it settles.
	 */
	const drawLive = useCallback(
		(ctx: CanvasRenderingContext2D, size: Size, wet: boolean) => {
			const live = liveRef.current;
			if (!live || latest.current.mode !== "draw") return;
			const unit = size.width;
			const { points } = live;
			const swell = wet ? live.wet : 0;
			const widths = points.map((point) => point.w);
			if (swell > 0) {
				let distance = 0;
				for (let i = points.length - 1; i >= 0; i--) {
					if (i < points.length - 1) {
						distance +=
							Math.hypot(
								points[i + 1].x - points[i].x,
								points[i + 1].y - points[i].y,
							) * unit;
					}
					const pool = Math.max(0, 1 - distance / POOL_LENGTH);
					widths[i] *= 1 + swell * (0.06 + 0.5 * pool * pool);
				}
			}
			drawInk(ctx, points, unit, (i) => widths[i]);
			if (!wet) return;
			// Bridge the last laid point to the nib so the tail never gaps.
			const end = points[points.length - 1];
			ctx.lineWidth = widths[widths.length - 1];
			ctx.beginPath();
			ctx.moveTo(end.x * unit, end.y * unit);
			ctx.lineTo(live.tip.x, live.tip.y);
			ctx.stroke();
		},
		[],
	);

	/** Re-renders settled ink into the offscreen layer. */
	const renderSettled = useCallback(() => {
		const canvas = canvasRef.current;
		const settled = settledRef.current;
		const size = sizeRef.current;
		const ctx = settled?.getContext("2d");
		if (!canvas || !settled || !ctx || !size.width) return;
		colorRef.current = getComputedStyle(canvas).color || colorRef.current;
		ctx.setTransform(1, 0, 0, 1, 0, 0);
		ctx.clearRect(0, 0, settled.width, settled.height);
		prepare(ctx, size.scale, colorRef.current);
		drawSettled(ctx, size);
	}, [drawSettled]);

	const paint = useCallback(() => {
		const canvas = canvasRef.current;
		const settled = settledRef.current;
		const size = sizeRef.current;
		const ctx = canvas?.getContext("2d");
		if (!canvas || !settled || !ctx || !size.width) return;
		ctx.setTransform(1, 0, 0, 1, 0, 0);
		ctx.clearRect(0, 0, canvas.width, canvas.height);
		ctx.drawImage(settled, 0, 0);
		prepare(ctx, size.scale, colorRef.current);
		drawLive(ctx, size, true);
	}, [drawLive]);

	const redraw = useCallback(() => {
		renderSettled();
		paint();
	}, [renderSettled, paint]);

	const hasSignature = useCallback(() => {
		const { mode, typedName } = latest.current;
		if (mode === "type") return typedName.trim() !== "";
		return (
			strokesRef.current.length > 0 ||
			baseRef.current !== null ||
			liveRef.current !== null
		);
	}, []);

	const toDataURL = useCallback(() => {
		const size = sizeRef.current;
		if (!hasSignature() || !size.width) return null;
		const scale = Math.max(size.scale, 2);
		const out = document.createElement("canvas");
		out.width = Math.round(size.width * scale);
		out.height = Math.round(size.height * scale);
		const ctx = out.getContext("2d");
		if (!ctx) return null;
		prepare(ctx, scale, colorRef.current);
		drawSettled(ctx, size);
		drawLive(ctx, size, false);
		return out.toDataURL("image/png");
	}, [drawLive, drawSettled, hasSignature]);

	const emit = useCallback(() => {
		const next = toDataURL();
		lastEmittedRef.current = next;
		setConfirmed(false);
		latest.current.onValueChange?.(next);
	}, [toDataURL]);

	const syncInk = useCallback(() => {
		setInkCount(strokesRef.current.length + (baseRef.current ? 1 : 0));
	}, []);

	const stopLoop = useCallback(() => {
		cancelAnimationFrame(frameRef.current);
		frameRef.current = 0;
	}, []);

	const advance = useCallback(
		(live: LiveStroke, sample: Sample, dt: number, instant = false) => {
			const { smoothing, reducedMotion, minWidth, maxWidth } = latest.current;
			const tau = instant || reducedMotion ? 0 : smoothing;
			const k = tau > 0 ? 1 - Math.exp(-dt / tau) : 1;
			live.tip.x += (sample.x - live.tip.x) * k;
			live.tip.y += (sample.y - live.tip.y) * k;
			live.target = sample;
			live.elapsed += dt;
			const distance = Math.hypot(
				live.tip.x - live.last.x,
				live.tip.y - live.last.y,
			);
			if (distance < MIN_STEP) return;
			const speed = distance / Math.max(live.elapsed, 1);
			live.velocity = 0.6 * speed + 0.4 * live.velocity;
			let width = Math.max(minWidth, maxWidth / (1 + live.velocity));
			if (live.pen && sample.pressure > 0) {
				const pressed = minWidth + (maxWidth - minWidth) * sample.pressure;
				width = (width + pressed) / 2;
			}
			width = live.last.w + (width - live.last.w) * 0.35;
			const unit = sizeRef.current.width;
			live.points.push({
				x: live.tip.x / unit,
				y: live.tip.y / unit,
				w: width,
			});
			live.last = { x: live.tip.x, y: live.tip.y, w: width };
			live.elapsed = 0;
		},
		[],
	);

	/** Moves the settling stroke into the settled layer. */
	const commitLive = useCallback(() => {
		const live = liveRef.current;
		if (!live) return;
		stopLoop();
		// Finish the tail at once: lay down samples the frame loop never reached.
		for (const sample of live.pending) advance(live, sample, 8, true);
		advance(live, live.target, 8, true);
		liveRef.current = null;
		const wasEmpty =
			strokesRef.current.length === 0 && baseRef.current === null;
		strokesRef.current = [...strokesRef.current, live.points];
		redraw();
		syncInk();
		setPenDown(false);
		emit();
		if (wasEmpty) setAnnouncement("Signature added");
	}, [advance, emit, redraw, stopLoop, syncInk]);

	const tick = useCallback(
		(now: number) => {
			frameRef.current = 0;
			const live = liveRef.current;
			if (!live) return;
			const dt = clamp(now - live.time, 0, 64);
			live.time = now;
			if (live.pending.length > 0) {
				const step = dt / live.pending.length;
				for (const sample of live.pending) advance(live, sample, step);
				live.pending = [];
			} else if (live.settleStart === null) {
				advance(live, live.target, dt);
			}
			if (live.released) {
				const reduced = latest.current.reducedMotion;
				const gap = Math.hypot(
					live.target.x - live.tip.x,
					live.target.y - live.tip.y,
				);
				if (live.settleStart === null && (gap < 0.5 || reduced)) {
					live.settleStart = now;
				}
				if (live.settleStart !== null) {
					const t = reduced ? 1 : (now - live.settleStart) / SETTLE_MS;
					live.wet = 1 - easeOutCubic(clamp(t, 0, 1));
					if (t >= 1) {
						commitLive();
						return;
					}
				}
			}
			paint();
			frameRef.current = requestAnimationFrame(tick);
		},
		[advance, commitLive, paint],
	);

	const startLoop = useCallback(() => {
		if (!frameRef.current) frameRef.current = requestAnimationFrame(tick);
	}, [tick]);

	/** Ends a clear fade early, e.g. when the user starts signing again. */
	const finishClearing = useCallback(() => {
		const clearing = clearingRef.current;
		if (!clearing) return;
		clearingRef.current = null;
		clearing.reset();
		clearing.animation.cancel();
	}, []);

	const resetInk = useCallback(() => {
		stopLoop();
		liveRef.current = null;
		strokesRef.current = [];
		baseRef.current = null;
		setPenDown(false);
		syncInk();
	}, [stopLoop, syncInk]);

	const clear = useCallback(() => {
		finishClearing();
		const reset = () => {
			resetInk();
			setTypedName("");
			latest.current.typedName = "";
			redraw();
			emit();
			setAnnouncement("Signature cleared");
			latest.current.onClear?.();
		};
		const canvas = canvasRef.current;
		if (!canvas || latest.current.reducedMotion) {
			reset();
			return;
		}
		const animation = canvas.animate(
			[
				{ opacity: 1, filter: "blur(0px)" },
				{ opacity: 0, filter: "blur(2px)" },
			],
			{ duration: CLEAR_MS, easing: EASE_OUT, fill: "forwards" },
		);
		clearingRef.current = { animation, reset };
		animation.onfinish = () => {
			if (clearingRef.current?.animation === animation) finishClearing();
		};
	}, [emit, finishClearing, redraw, resetInk]);

	const undo = useCallback(() => {
		finishClearing();
		if (liveRef.current) {
			stopLoop();
			liveRef.current = null;
			setPenDown(false);
		} else if (strokesRef.current.length > 0) {
			strokesRef.current = strokesRef.current.slice(0, -1);
		} else if (baseRef.current) {
			baseRef.current = null;
		} else {
			return;
		}
		redraw();
		syncInk();
		emit();
		const empty = strokesRef.current.length === 0 && !baseRef.current;
		setAnnouncement(empty ? "Signature cleared" : "Last stroke removed");
	}, [emit, finishClearing, redraw, stopLoop, syncInk]);

	useImperativeHandle(
		ref,
		() => ({
			clear,
			undo,
			toDataURL,
			isEmpty: () => !hasSignature(),
		}),
		[clear, undo, toDataURL, hasSignature],
	);

	// Size the backing store to the pad, the device pixel ratio and any CSS zoom.
	useLayoutEffect(() => {
		const pad = padRef.current;
		const canvas = canvasRef.current;
		if (!pad || !canvas) return;
		settledRef.current ??= document.createElement("canvas");
		const layout = () => {
			const width = pad.clientWidth;
			const height = pad.clientHeight;
			if (!width || !height) return;
			const rect = pad.getBoundingClientRect();
			const cssZoom =
				(pad as HTMLElement & { currentCSSZoom?: number }).currentCSSZoom ?? 1;
			const scale = clamp(
				window.devicePixelRatio * Math.max(rect.width / width, cssZoom),
				1,
				MAX_SCALE,
			);
			const current = sizeRef.current;
			if (
				current.width === width &&
				current.height === height &&
				current.scale === scale
			) {
				return;
			}
			sizeRef.current = { width, height, scale };
			for (const target of [canvas, settledRef.current]) {
				if (!target) continue;
				target.width = Math.round(width * scale);
				target.height = Math.round(height * scale);
			}
			redraw();
		};
		layout();
		const resize = new ResizeObserver(layout);
		resize.observe(pad);
		// Follow theme switches when the ink uses `currentColor` or a CSS variable.
		const theme = new MutationObserver(redraw);
		theme.observe(document.documentElement, {
			attributes: true,
			attributeFilter: ["class", "style", "data-theme"],
		});
		return () => {
			resize.disconnect();
			theme.disconnect();
		};
	}, [redraw]);

	useEffect(() => () => stopLoop(), [stopLoop]);

	// Recolor, re-letter or re-render whenever the inputs to the ink change.
	// biome-ignore lint/correctness/useExhaustiveDependencies: these props are read through `latest`
	useEffect(() => {
		redraw();
	}, [redraw, penColor, activeMode, typedName, fallbackFont]);

	// Typed fonts may arrive after the first paint.
	useEffect(() => {
		if (!fallbackInput || !document.fonts) return;
		let active = true;
		void document.fonts.ready.then(() => {
			if (active) redraw();
		});
		return () => {
			active = false;
		};
	}, [fallbackInput, redraw]);

	// Load `value`, or `defaultValue` on mount, unless it is the image this
	// pad just emitted.
	const initialValue = useRef(defaultValue).current;
	const source = value === undefined ? initialValue : value;
	useEffect(() => {
		if (source === lastEmittedRef.current) return;
		lastEmittedRef.current = source;
		finishClearing();
		resetInk();
		if (!source) {
			setTypedName("");
			latest.current.typedName = "";
			redraw();
			return;
		}
		setMode("draw");
		latest.current.mode = "draw";
		const image = new Image();
		let active = true;
		image.onload = () => {
			if (!active) return;
			baseRef.current = image;
			redraw();
			syncInk();
		};
		image.src = source;
		return () => {
			active = false;
		};
	}, [source, finishClearing, resetInk, redraw, syncInk]);

	const localPoint = (event: PointerEvent): Sample => {
		const pad = padRef.current;
		const { width, height } = sizeRef.current;
		if (!pad) return { x: 0, y: 0, pressure: 0 };
		const rect = pad.getBoundingClientRect();
		return {
			x: ((event.clientX - rect.left) * width) / rect.width,
			y: ((event.clientY - rect.top) * height) / rect.height,
			pressure: event.pressure,
		};
	};

	const handlePointerDown = (event: ReactPointerEvent<HTMLDivElement>) => {
		if (disabled || activeMode !== "draw") return;
		if (event.pointerType === "mouse" && event.button !== 0) return;
		// One pen at a time: a second finger never jumps the stroke.
		if (liveRef.current && !liveRef.current.released) return;
		finishClearing();
		commitLive();
		try {
			event.currentTarget.setPointerCapture(event.pointerId);
		} catch {
			// Synthetic events have no capturable pointer.
		}
		const start = localPoint(event.nativeEvent);
		const { minWidth, maxWidth } = latest.current;
		const width = (minWidth + maxWidth) / 2;
		const unit = sizeRef.current.width;
		liveRef.current = {
			pointerId: event.pointerId,
			pen: event.pointerType === "pen",
			points: [{ x: start.x / unit, y: start.y / unit, w: width }],
			pending: [],
			target: start,
			tip: { x: start.x, y: start.y },
			last: { x: start.x, y: start.y, w: width },
			elapsed: 0,
			velocity: 0,
			time: performance.now(),
			released: false,
			wet: 1,
			settleStart: null,
		};
		setPenDown(true);
		setConfirmed(false);
		paint();
		startLoop();
	};

	const handlePointerMove = (event: ReactPointerEvent<HTMLDivElement>) => {
		const live = liveRef.current;
		if (!live || live.released || live.pointerId !== event.pointerId) return;
		const coalesced = event.nativeEvent.getCoalescedEvents?.() ?? [];
		const events = coalesced.length > 0 ? coalesced : [event.nativeEvent];
		for (const item of events) live.pending.push(localPoint(item));
		startLoop();
	};

	const handlePointerEnd = (event: ReactPointerEvent<HTMLDivElement>) => {
		const live = liveRef.current;
		if (!live || live.released || live.pointerId !== event.pointerId) return;
		live.pending.push(localPoint(event.nativeEvent));
		live.released = true;
		startLoop();
	};

	const handleKeyDown = (event: ReactKeyboardEvent<HTMLDivElement>) => {
		if (
			(event.metaKey || event.ctrlKey) &&
			!event.shiftKey &&
			event.key.toLowerCase() === "z"
		) {
			event.preventDefault();
			undo();
		}
	};

	const handleConfirm = () => {
		if (disabled || isEmpty) return;
		commitLive();
		const dataUrl = toDataURL();
		if (!dataUrl) return;
		onConfirm?.(dataUrl);
		setConfirmed(true);
		setAnnouncement("Signature confirmed");
		if (haptics) void haptic("light");
	};

	const switchMode = (next: SignatureStrokeMode) => {
		if (next === mode) return;
		commitLive();
		setMode(next);
		latest.current.mode = next;
		redraw();
		emit();
	};

	const canUndo = activeMode === "draw" && !isEmpty && !disabled;
	const swap = reducedMotion
		? { duration: 0 }
		: ({ type: "spring", duration: 0.3, bounce: 0 } as const);

	return (
		<div
			data-slot="signature-stroke"
			data-state={isEmpty ? "empty" : "signed"}
			data-mode={activeMode}
			data-disabled={disabled || undefined}
			className={cn(
				"flex w-full max-w-md flex-col gap-3 text-foreground",
				className,
			)}
			{...props}
		>
			<div
				ref={padRef}
				role="img"
				aria-label={label}
				aria-describedby={descriptionId}
				tabIndex={disabled || activeMode !== "draw" ? -1 : 0}
				data-slot="signature-stroke-pad"
				onPointerDown={handlePointerDown}
				onPointerMove={handlePointerMove}
				onPointerUp={handlePointerEnd}
				onPointerCancel={handlePointerEnd}
				onLostPointerCapture={handlePointerEnd}
				onKeyDown={handleKeyDown}
				className={cn(
					"relative aspect-[5/2] w-full touch-none select-none overflow-hidden rounded-2xl border border-border bg-card shadow-xs outline-none transition-[border-color,box-shadow] duration-150 [-webkit-touch-callout:none] focus-visible:border-ring focus-visible:ring-3 focus-visible:ring-ring/50 dark:bg-input/30",
					activeMode === "draw" && !disabled && "cursor-crosshair",
					disabled && "cursor-not-allowed opacity-60",
				)}
			>
				<span
					aria-hidden
					data-slot="signature-stroke-placeholder"
					className={cn(
						"pointer-events-none absolute inset-x-0 top-[38%] text-center text-muted-foreground text-sm transition-opacity duration-200 ease-out",
						!isEmpty && "opacity-0",
					)}
				>
					{placeholder}
				</span>
				<span
					aria-hidden
					data-slot="signature-stroke-baseline"
					className="pointer-events-none absolute inset-x-[7%] flex items-end gap-2"
					style={{ top: `${BASELINE * 100}%` }}
				>
					<span className="-mb-px text-muted-foreground/80 text-xs leading-none">
						✕
					</span>
					<span className="h-px flex-1 border-border border-t border-dashed" />
				</span>
				<canvas
					ref={canvasRef}
					aria-hidden
					data-slot="signature-stroke-canvas"
					className="pointer-events-none absolute inset-0 size-full"
					style={{ color: penColor }}
				/>
			</div>

			<span id={descriptionId} className="sr-only">
				{activeMode === "draw"
					? "Draw your signature with a mouse, finger or stylus. Press Control or Command Z to undo the last stroke."
					: "Type your full name to sign."}
				{fallbackInput && " Use the Draw and Type buttons to switch methods."}
			</span>

			{activeMode === "type" && (
				<input
					type="text"
					data-slot="signature-stroke-input"
					aria-label="Type your full name"
					placeholder="Type your full name"
					autoComplete="name"
					spellCheck={false}
					disabled={disabled}
					value={typedName}
					onChange={(event) => {
						setTypedName(event.target.value);
						latest.current.typedName = event.target.value;
						emit();
					}}
					className="h-9 w-full rounded-lg border border-input bg-transparent px-3 text-sm shadow-xs outline-none transition-[border-color,box-shadow] duration-150 placeholder:text-muted-foreground focus-visible:border-ring focus-visible:ring-3 focus-visible:ring-ring/50 disabled:opacity-50 dark:bg-input/30"
				/>
			)}

			<div
				data-slot="signature-stroke-toolbar"
				className="flex items-center gap-1.5"
			>
				{fallbackInput && (
					<div
						role="group"
						aria-label="Signature method"
						className="mr-1 inline-flex h-8 items-center rounded-lg bg-muted p-0.5"
					>
						{(["draw", "type"] as const).map((option) => (
							<button
								key={option}
								type="button"
								aria-pressed={mode === option}
								disabled={disabled}
								onClick={() => switchMode(option)}
								className="h-7 cursor-pointer rounded-md px-2.5 font-medium text-muted-foreground text-xs capitalize outline-none transition-[background-color,color,box-shadow] duration-150 focus-visible:ring-3 focus-visible:ring-ring/50 disabled:pointer-events-none aria-pressed:bg-background aria-pressed:text-foreground aria-pressed:shadow-xs dark:aria-pressed:bg-input/60"
							>
								{option}
							</button>
						))}
					</div>
				)}
				<button
					type="button"
					aria-label="Undo last stroke"
					disabled={!canUndo}
					onClick={undo}
					data-slot="signature-stroke-undo"
					className={cn(toolClassName, "w-8 px-0")}
				>
					<Undo2Icon aria-hidden />
				</button>
				<button
					type="button"
					disabled={isEmpty || disabled}
					onClick={clear}
					data-slot="signature-stroke-clear"
					className={toolClassName}
				>
					<EraserIcon aria-hidden />
					Clear
				</button>
				<button
					type="button"
					aria-disabled={isEmpty || disabled || undefined}
					onClick={handleConfirm}
					data-slot="signature-stroke-confirm"
					data-confirmed={confirmed || undefined}
					className="ml-auto inline-flex h-8 cursor-pointer items-center justify-center overflow-hidden rounded-lg bg-primary px-3.5 font-medium text-primary-foreground text-sm shadow-xs outline-none transition-[background-color,opacity,transform] duration-150 ease-out hover:bg-primary/90 focus-visible:ring-3 focus-visible:ring-ring/50 active:scale-[0.97] aria-disabled:cursor-not-allowed aria-disabled:opacity-50 aria-disabled:active:scale-100 aria-disabled:hover:bg-primary"
				>
					<AnimatePresence mode="popLayout" initial={false}>
						<motion.span
							key={confirmed ? "confirmed" : "idle"}
							initial={{ opacity: 0, scale: 0.9, filter: "blur(4px)" }}
							animate={{ opacity: 1, scale: 1, filter: "blur(0px)" }}
							exit={{ opacity: 0, scale: 0.9, filter: "blur(4px)" }}
							transition={swap}
							className="inline-flex items-center gap-1.5 [&_svg]:size-4"
						>
							{confirmed && <CheckIcon aria-hidden />}
							{confirmed ? confirmedLabel : confirmLabel}
						</motion.span>
					</AnimatePresence>
				</button>
			</div>

			<span aria-live="polite" className="sr-only">
				{announcement}
			</span>
		</div>
	);
}

const toolClassName =
	"inline-flex h-8 cursor-pointer items-center justify-center gap-1.5 rounded-lg px-2.5 font-medium text-muted-foreground text-sm outline-none transition-[background-color,color,transform] duration-150 ease-out hover:bg-muted hover:text-foreground focus-visible:ring-3 focus-visible:ring-ring/50 active:scale-[0.97] disabled:pointer-events-none disabled:opacity-40 [&_svg]:size-4 [&_svg]:shrink-0";

export default SignatureStroke;
