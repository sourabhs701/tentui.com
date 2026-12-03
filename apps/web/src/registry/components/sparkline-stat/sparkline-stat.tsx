"use client";

import { ArrowUpRight } from "lucide-react";
import {
	AnimatePresence,
	type AnimationPlaybackControls,
	animate,
	motion,
	useMotionValue,
	useMotionValueEvent,
	useReducedMotion,
	useTransform,
	type Variants,
} from "motion/react";
import {
	type ComponentProps,
	type KeyboardEvent,
	type PointerEvent,
	useCallback,
	useEffect,
	useId,
	useLayoutEffect,
	useMemo,
	useRef,
	useState,
} from "react";
import { useWebHaptics } from "web-haptics/react";
import { cn } from "@/lib/utils";

/** The marker hops between points on a short, critically damped spring. */
const markerSpring = { type: "spring", stiffness: 400, damping: 35 } as const;
/** New data reshapes the line on a calm spring instead of snapping. */
const morphSpring = { type: "spring", bounce: 0, visualDuration: 0.5 } as const;
const arrowSpring = {
	type: "spring",
	bounce: 0,
	visualDuration: 0.24,
} as const;
const swapTransition = {
	duration: 0.18,
	ease: [0.23, 1, 0.32, 1],
} as const;

/** The SVG is drawn in a 100-unit-wide box and stretched to the plot's width. */
const VIEW_WIDTH = 100;
/** Room, in px, above the highest and below the lowest point. */
const INSET_Y = 5;
/** How much of the tile must be on screen before the line draws in. */
const DRAW_THRESHOLD = 0.35;

export interface SparklineStatDelta {
	/** The change over the period. `0.12` reads as 12% with `format: "percent"`. */
	value: number;
	/** `percent` formats a ratio; `number` reuses the stat's `format`. */
	format?: "percent" | "number";
}

export interface SparklineStatProps
	extends Omit<ComponentProps<"figure">, "children" | "ref"> {
	/** The series, oldest first. Non-finite values are skipped. */
	data: number[];
	/** The headline value. Defaults to the last point in `data`. */
	value?: number;
	/** Names the stat, and the chart for assistive technology. */
	label?: string;
	/** Shown under the value when no point is active. Defaults to the last point's label. */
	caption?: string;
	/** Formats the headline, the delta in `number` mode, and spoken values. */
	format?: (value: number) => string;
	/** Names a point by index, e.g. a weekday. Shown while a point is active. */
	formatLabel?: (index: number) => string;
	/** A change badge beside the label. Its sign sets the color. */
	delta?: SparklineStatDelta;
	/** Which direction counts as good: `down` suits latency, costs, or churn. */
	positive?: "up" | "down";
	/** Controlled active point. `null` shows the headline value. */
	activeIndex?: number | null;
	/** Initial active point when uncontrolled. */
	defaultActiveIndex?: number | null;
	/** Called when hover, touch, or the keyboard moves the active point. */
	onActiveIndexChange?: (index: number | null) => void;
	/** `area` fills under the line; `line` draws the stroke only. */
	variant?: "area" | "line";
	/** Height of the sparkline in px. */
	height?: number;
	/** Locale for the default number formats. */
	locale?: string;
	/** A light selection haptic when touch or the keyboard moves the active point. */
	haptics?: boolean;
	className?: string;
}

type Tone = "positive" | "negative" | "neutral";

interface Paths {
	line: string;
	area: string;
	/** Each point's y, in px from the top of the plot. */
	ys: number[];
}

function clamp(value: number, min: number, max: number) {
	return Math.min(Math.max(value, min), max);
}

function sameSeries(a: number[], b: number[]) {
	return a.length === b.length && a.every((value, i) => value === b[i]);
}

/** Keeps the same array while the values are equal, so inline `data` never re-morphs. */
function useSeries(data: number[]) {
	const ref = useRef<number[]>([]);
	const next = data.filter(Number.isFinite);
	if (!sameSeries(ref.current, next)) ref.current = next;
	return ref.current;
}

/** Each point's height from 0 (lowest) to 1 (highest). A flat series sits mid-plot. */
function normalize(series: number[]) {
	if (series.length === 0) return [];
	const low = Math.min(...series);
	const high = Math.max(...series);
	if (high === low) return series.map(() => 0.5);
	return series.map((value) => (value - low) / (high - low));
}

/** Where point `index` sits across the plot, from 0 to 1. A lone point sits at the end. */
function fractionAt(index: number, count: number) {
	return count > 1 ? index / (count - 1) : 1;
}

/** The shape's height at fraction `f`, so two series of any length can blend. */
function sampleShape(shape: number[], f: number) {
	const n = shape.length;
	if (n === 0) return 0.5;
	if (n === 1) return shape[0];
	const position = clamp(f, 0, 1) * (n - 1);
	const i = Math.min(Math.floor(position), n - 2);
	return shape[i] + (shape[i + 1] - shape[i]) * (position - i);
}

/**
 * Tangents for a monotone cubic through the points, so the curve never
 * overshoots a peak or dips below a trough between two points.
 */
function monotoneTangents(xs: number[], ys: number[]) {
	const n = xs.length;
	const secants = Array.from(
		{ length: n - 1 },
		(_, i) => (ys[i + 1] - ys[i]) / (xs[i + 1] - xs[i]),
	);
	const tangents = new Array<number>(n).fill(0);
	for (let i = 1; i < n - 1; i++) {
		const s0 = secants[i - 1];
		const s1 = secants[i];
		if (s0 * s1 <= 0) continue;
		tangents[i] =
			(Math.sign(s0) + Math.sign(s1)) *
			Math.min(Math.abs(s0), Math.abs(s1), 0.25 * Math.abs(s0 + s1));
	}
	tangents[0] = secants[0];
	tangents[n - 1] = secants[n - 2];
	return tangents;
}

function buildPaths(shape: number[], height: number): Paths | null {
	const n = shape.length;
	if (n === 0) return null;
	const top = INSET_Y;
	const bottom = height - INSET_Y;
	const ys = shape.map((v) => bottom - v * (bottom - top));
	if (n === 1) {
		// One point has no trend yet: a level line leading to it.
		return { line: `M0,${ys[0]}H${VIEW_WIDTH}`, area: "", ys };
	}
	const xs = shape.map((_, i) => fractionAt(i, n) * VIEW_WIDTH);
	const tangents = monotoneTangents(xs, ys);
	let line = `M${xs[0]},${ys[0]}`;
	for (let i = 0; i < n - 1; i++) {
		const dx = (xs[i + 1] - xs[i]) / 3;
		line += `C${xs[i] + dx},${ys[i] + dx * tangents[i]},${xs[i + 1] - dx},${
			ys[i + 1] - dx * tangents[i + 1]
		},${xs[i + 1]},${ys[i + 1]}`;
	}
	return { line, area: `${line}V${height}H0Z`, ys };
}

const swapVariants: Variants = {
	enter: ({ direction, reduce }: SwapCustom) => ({
		opacity: 0,
		y: reduce ? 0 : direction * 6,
		filter: reduce ? "blur(0px)" : "blur(2px)",
	}),
	center: { opacity: 1, y: 0, filter: "blur(0px)" },
	exit: ({ direction, reduce }: SwapCustom) => ({
		opacity: 0,
		y: reduce ? 0 : direction * -6,
		filter: reduce ? "blur(0px)" : "blur(2px)",
	}),
};

interface SwapCustom {
	/** 1 slides the new text up from below, -1 down from above, 0 fades in place. */
	direction: number;
	reduce: boolean;
}

/** Crossfades text in place: the old value lifts out while the new one settles. */
function Swap({
	text,
	direction,
	reduce,
}: {
	text: string;
	direction: number;
	reduce: boolean;
}) {
	const custom: SwapCustom = { direction, reduce };
	return (
		<span className="relative inline-flex max-w-full">
			<AnimatePresence mode="popLayout" initial={false} custom={custom}>
				<motion.span
					key={text}
					custom={custom}
					variants={swapVariants}
					initial="enter"
					animate="center"
					exit="exit"
					transition={swapTransition}
					className="inline-block truncate whitespace-pre"
				>
					{text}
				</motion.span>
			</AnimatePresence>
		</span>
	);
}

export function SparklineStat({
	data,
	value: valueProp,
	label,
	caption,
	format: formatProp,
	formatLabel,
	delta,
	positive = "up",
	activeIndex: activeIndexProp,
	defaultActiveIndex = null,
	onActiveIndexChange,
	variant = "area",
	height = 64,
	locale = "en-US",
	haptics = true,
	className,
	...props
}: SparklineStatProps) {
	const series = useSeries(data);
	const count = series.length;
	const last = count - 1;

	const controlled = activeIndexProp !== undefined;
	const [internalIndex, setInternalIndex] = useState(defaultActiveIndex);
	const rawIndex = controlled ? activeIndexProp : internalIndex;
	const activeIndex =
		rawIndex === null || count === 0
			? null
			: clamp(Math.round(rawIndex), 0, last);
	const shownIndex = activeIndex ?? last;

	const reduce = useReducedMotion() ?? false;
	const { trigger: haptic } = useWebHaptics();
	const gradientId = `sparkline-stat-${useId().replace(/[^a-zA-Z0-9-]/g, "")}`;

	const rootRef = useRef<HTMLElement>(null);
	const plotRef = useRef<HTMLDivElement>(null);
	const lineRef = useRef<SVGPathElement>(null);
	const areaRef = useRef<SVGPathElement>(null);
	const activeRef = useRef(activeIndex);
	activeRef.current = activeIndex;

	const defaultFormat = useMemo(() => {
		const formatter = new Intl.NumberFormat(locale);
		return (n: number) => formatter.format(n);
	}, [locale]);
	const format = formatProp ?? defaultFormat;

	// Draws in once, the first time the tile is on screen; re-renders never replay it.
	const [drawn, setDrawn] = useState(false);
	useEffect(() => {
		const root = rootRef.current;
		if (!root || typeof IntersectionObserver === "undefined") {
			setDrawn(true);
			return;
		}
		const observer = new IntersectionObserver(
			([entry]) => {
				if (!entry?.isIntersecting) return;
				setDrawn(true);
				observer.disconnect();
			},
			{ threshold: DRAW_THRESHOLD },
		);
		observer.observe(root);
		return () => observer.disconnect();
	}, []);

	// ── Line morph ───────────────────────────────────────────────────────────
	const shape = useMemo(() => normalize(series), [series]);
	const paths = useMemo(() => buildPaths(shape, height), [shape, height]);
	const heightRef = useRef(height);
	heightRef.current = height;
	const targetShapeRef = useRef(shape);
	const fromShapeRef = useRef(shape);
	const paintedShapeRef = useRef(shape);
	const morph = useMotionValue(1);
	const morphRef = useRef<AnimationPlaybackControls | null>(null);

	/** Writes the in-between line straight to the DOM, every frame of a morph. */
	const paint = useCallback(() => {
		const to = targetShapeRef.current;
		const from = fromShapeRef.current;
		const t = morph.get();
		const n = to.length;
		const shapeNow =
			t >= 1
				? to
				: to.map((v, i) => {
						const a = sampleShape(from, fractionAt(i, n));
						return a + (v - a) * t;
					});
		paintedShapeRef.current = shapeNow;
		const built = buildPaths(shapeNow, heightRef.current);
		lineRef.current?.setAttribute("d", built?.line ?? "");
		areaRef.current?.setAttribute("d", built?.area ?? "");
	}, [morph]);

	useMotionValueEvent(morph, "change", paint);

	useLayoutEffect(() => {
		if (targetShapeRef.current === shape) return;
		morphRef.current?.stop();
		fromShapeRef.current = paintedShapeRef.current;
		targetShapeRef.current = shape;
		if (reduce || fromShapeRef.current.length === 0 || shape.length === 0) {
			morph.jump(1);
			paint();
			return;
		}
		morph.jump(0);
		paint();
		morphRef.current = animate(morph, 1, morphSpring);
	}, [shape, reduce, morph, paint]);

	useEffect(() => () => morphRef.current?.stop(), []);

	// ── Marker ───────────────────────────────────────────────────────────────
	const markerX = useMotionValue(1);
	const markerY = useMotionValue(height / 2);
	const markerTranslate = useTransform(markerX, (f) => `${f * 100}%`);
	const markerPlacedRef = useRef(false);

	useEffect(() => {
		if (!paths) return;
		const x = fractionAt(shownIndex, count);
		const y = paths.ys[shownIndex] ?? height / 2;
		if (reduce || !markerPlacedRef.current) {
			markerPlacedRef.current = true;
			markerX.jump(x);
			markerY.jump(y);
			return;
		}
		const springs = [
			animate(markerX, x, markerSpring),
			animate(markerY, y, markerSpring),
		];
		return () => {
			for (const spring of springs) spring.stop();
		};
	}, [paths, shownIndex, count, height, reduce, markerX, markerY]);

	// ── Active point ─────────────────────────────────────────────────────────
	/**
	 * `tick` plays the selection haptic. Touch and keys tick; a mouse hover
	 * doesn't, since it has no hand on the device and browsers block
	 * vibration before the first tap.
	 */
	const setActive = (next: number | null, tick = false) => {
		if (next === activeRef.current) return;
		activeRef.current = next;
		if (!controlled) setInternalIndex(next);
		onActiveIndexChange?.(next);
		if (tick && next !== null && haptics) void haptic("selection");
	};

	const indexFromPointer = (event: PointerEvent<HTMLDivElement>) => {
		const plot = plotRef.current;
		if (!plot || count === 0) return null;
		const rect = plot.getBoundingClientRect();
		const f = rect.width > 0 ? (event.clientX - rect.left) / rect.width : 1;
		return count > 1 ? Math.round(clamp(f, 0, 1) * last) : 0;
	};

	const handlePointerDown = (event: PointerEvent<HTMLDivElement>) => {
		if (event.pointerType === "touch") setActive(indexFromPointer(event), true);
	};
	const handlePointerMove = (event: PointerEvent<HTMLDivElement>) => {
		// A finger only scrubs while it is down; a mouse scrubs on hover.
		if (event.pointerType === "touch" && event.buttons === 0) return;
		setActive(indexFromPointer(event), event.pointerType === "touch");
	};
	const handlePointerEnd = (event: PointerEvent<HTMLDivElement>) => {
		if (event.type === "pointerleave" && event.pointerType === "touch") return;
		if (event.type === "pointerup" && event.pointerType !== "touch") return;
		setActive(null);
	};

	const handleKeyDown = (event: KeyboardEvent<HTMLDivElement>) => {
		if (count === 0) return;
		const current = activeRef.current;
		let next: number | null;
		switch (event.key) {
			case "ArrowLeft":
			case "ArrowDown":
				next =
					current === null ? Math.max(last - 1, 0) : Math.max(current - 1, 0);
				break;
			case "ArrowRight":
			case "ArrowUp":
				next = current === null ? last : Math.min(current + 1, last);
				break;
			case "Home":
				next = 0;
				break;
			case "End":
				next = last;
				break;
			case "Escape":
				if (current === null) return;
				next = null;
				break;
			default:
				return;
		}
		event.preventDefault();
		setActive(next, true);
	};

	// ── Text ─────────────────────────────────────────────────────────────────
	const headline =
		activeIndex !== null ? series[activeIndex] : (valueProp ?? series[last]);
	const headlineText = headline === undefined ? "—" : format(headline);
	const labelFor = (index: number) =>
		formatLabel?.(index) ?? `Point ${index + 1} of ${count}`;
	const captionText =
		activeIndex !== null
			? labelFor(activeIndex)
			: (caption ?? (formatLabel && count > 0 ? formatLabel(last) : ""));

	// The new value slides in from the side it came from: up for a rise.
	const previousHeadlineRef = useRef(headline);
	const directionRef = useRef(0);
	if (previousHeadlineRef.current !== headline) {
		const before = previousHeadlineRef.current;
		directionRef.current =
			before === undefined || headline === undefined
				? 0
				: Math.sign(headline - before);
		previousHeadlineRef.current = headline;
	}

	const trend =
		delta !== undefined
			? Math.sign(delta.value)
			: count > 1
				? Math.sign(series[last] - series[0])
				: 0;
	const tone: Tone =
		trend === 0
			? "neutral"
			: trend > 0 === (positive === "up")
				? "positive"
				: "negative";
	const deltaText =
		delta === undefined
			? ""
			: delta.format === "number"
				? format(Math.abs(delta.value))
				: new Intl.NumberFormat(locale, {
						style: "percent",
						maximumFractionDigits: 1,
					}).format(Math.abs(delta.value));
	const direction = trend > 0 ? "up" : trend < 0 ? "down" : "flat";
	const latest = valueProp ?? series[last];
	const trendText =
		direction === "flat"
			? "unchanged"
			: `${direction}${deltaText ? ` ${deltaText}` : ""}`;
	const summary = [
		label,
		latest === undefined ? "No data" : format(latest),
		latest === undefined ? null : trendText,
	]
		.filter(Boolean)
		.join(", ");

	const valueText =
		count === 0
			? "No data"
			: `${activeIndex === null ? captionText || "Latest" : labelFor(shownIndex)}, ${format(series[shownIndex])}`;

	return (
		<figure
			ref={rootRef}
			aria-label={summary}
			data-slot="sparkline-stat"
			data-tone={tone}
			data-variant={variant}
			data-state={activeIndex === null ? "idle" : "active"}
			data-drawn={drawn || undefined}
			className={cn(
				"@container/sparkline-stat group/sparkline-stat m-0 flex w-full min-w-0 select-none flex-col gap-4 text-sm [-webkit-tap-highlight-color:transparent]",
				className,
			)}
			{...props}
		>
			<div
				data-slot="sparkline-stat-header"
				className="flex min-w-0 flex-col gap-1.5"
			>
				<div className="flex min-h-[22px] min-w-0 items-center justify-between gap-3">
					{label ? (
						<span
							data-slot="sparkline-stat-label"
							className="min-w-0 truncate font-medium text-[13px] text-muted-foreground tracking-[-0.005em]"
						>
							{label}
						</span>
					) : (
						<span />
					)}
					{delta !== undefined ? (
						<span
							data-slot="sparkline-stat-delta"
							className={cn(
								"inline-flex h-[22px] shrink-0 items-center gap-0.5 rounded-full px-2 font-medium text-[11px] tabular-nums tracking-[-0.005em] ring-1 ring-inset transition-[background-color,color,box-shadow] duration-200 motion-reduce:transition-none",
								"group-data-[tone=neutral]/sparkline-stat:bg-muted/80 group-data-[tone=neutral]/sparkline-stat:text-muted-foreground group-data-[tone=neutral]/sparkline-stat:ring-border/60",
								"group-data-[tone=positive]/sparkline-stat:bg-emerald-500/[0.09] group-data-[tone=positive]/sparkline-stat:text-emerald-700 group-data-[tone=positive]/sparkline-stat:ring-emerald-500/12 dark:group-data-[tone=positive]/sparkline-stat:bg-emerald-500/[0.12] dark:group-data-[tone=positive]/sparkline-stat:text-emerald-400 dark:group-data-[tone=positive]/sparkline-stat:ring-emerald-400/14",
								"group-data-[tone=negative]/sparkline-stat:bg-rose-500/[0.09] group-data-[tone=negative]/sparkline-stat:text-rose-700 group-data-[tone=negative]/sparkline-stat:ring-rose-500/12 dark:group-data-[tone=negative]/sparkline-stat:bg-rose-500/[0.12] dark:group-data-[tone=negative]/sparkline-stat:text-rose-400 dark:group-data-[tone=negative]/sparkline-stat:ring-rose-400/14",
							)}
						>
							<motion.span
								aria-hidden
								className="flex [&_svg]:size-3"
								initial={false}
								animate={{ rotate: trend > 0 ? 0 : trend < 0 ? 90 : 45 }}
								transition={reduce ? { duration: 0 } : arrowSpring}
							>
								<ArrowUpRight strokeWidth={2.5} />
							</motion.span>
							{deltaText}
						</span>
					) : null}
				</div>
				<div
					data-slot="sparkline-stat-value"
					className="flex min-w-0 font-semibold @[300px]/sparkline-stat:text-[34px] text-[28px] text-foreground tabular-nums leading-[1.1] tracking-[-0.035em]"
				>
					<Swap
						text={headlineText}
						direction={directionRef.current}
						reduce={reduce}
					/>
				</div>
				<div
					data-slot="sparkline-stat-caption"
					className={cn(
						"flex h-4 min-w-0 text-xs leading-4 tracking-[-0.005em] transition-colors duration-150 motion-reduce:transition-none",
						activeIndex === null
							? "text-muted-foreground/85"
							: "text-foreground/80",
					)}
				>
					<Swap text={captionText} direction={0} reduce={reduce} />
				</div>
			</div>

			<div
				ref={plotRef}
				role="slider"
				tabIndex={count === 0 ? -1 : 0}
				aria-label={label ? `${label} history` : "History"}
				aria-valuemin={0}
				aria-valuemax={Math.max(last, 0)}
				aria-valuenow={Math.max(shownIndex, 0)}
				aria-valuetext={valueText}
				aria-orientation="horizontal"
				aria-disabled={count === 0 || undefined}
				data-slot="sparkline-stat-plot"
				onPointerDown={handlePointerDown}
				onPointerMove={handlePointerMove}
				onPointerUp={handlePointerEnd}
				onPointerCancel={handlePointerEnd}
				onPointerLeave={handlePointerEnd}
				onKeyDown={handleKeyDown}
				onBlur={() => setActive(null)}
				style={{ height }}
				className={cn(
					"relative w-full touch-pan-y rounded-[3px] outline-none [-webkit-touch-callout:none]",
					// A taller invisible hit area, so the thin line is easy to find.
					"before:absolute before:inset-x-0 before:-inset-y-2.5 before:content-['']",
					"focus-visible:ring-2 focus-visible:ring-ring/60 focus-visible:ring-offset-4 focus-visible:ring-offset-background",
					"group-data-[tone=neutral]/sparkline-stat:text-foreground/70",
					"group-data-[tone=positive]/sparkline-stat:text-emerald-600 dark:group-data-[tone=positive]/sparkline-stat:text-emerald-400",
					"group-data-[tone=negative]/sparkline-stat:text-rose-600 dark:group-data-[tone=negative]/sparkline-stat:text-rose-400",
				)}
			>
				{paths ? (
					<>
						{variant === "area" && paths.area ? (
							<svg
								aria-hidden
								viewBox={`0 0 ${VIEW_WIDTH} ${height}`}
								preserveAspectRatio="none"
								className={cn(
									"pointer-events-none absolute inset-0 size-full overflow-visible transition-opacity delay-[520ms] duration-500 ease-out motion-reduce:transition-none",
									drawn ? "opacity-100" : "opacity-0",
								)}
							>
								<defs>
									<linearGradient id={gradientId} x1="0" x2="0" y1="0" y2="1">
										<stop
											offset="0%"
											stopColor="currentColor"
											stopOpacity={0.18}
										/>
										<stop
											offset="100%"
											stopColor="currentColor"
											stopOpacity={0}
										/>
									</linearGradient>
								</defs>
								<path
									ref={areaRef}
									d={paths.area}
									fill={`url(#${gradientId})`}
								/>
							</svg>
						) : null}

						{/* The line is revealed left to right by its clip, so the stroke never rescales. */}
						<div
							aria-hidden
							data-slot="sparkline-stat-line"
							className="pointer-events-none absolute inset-0 transition-[clip-path] duration-[900ms] ease-[cubic-bezier(0.25,1,0.5,1)] motion-reduce:transition-none"
							style={{
								clipPath: drawn
									? "inset(-8px -8px -8px -8px)"
									: "inset(-8px calc(100% + 8px) -8px -8px)",
							}}
						>
							<svg
								viewBox={`0 0 ${VIEW_WIDTH} ${height}`}
								preserveAspectRatio="none"
								className="absolute inset-0 size-full overflow-visible"
							>
								<path
									ref={lineRef}
									d={paths.line}
									fill="none"
									stroke="currentColor"
									strokeWidth={1.75}
									strokeLinecap="round"
									strokeLinejoin="round"
									vectorEffect="non-scaling-stroke"
								/>
							</svg>
						</div>

						<motion.div
							aria-hidden
							data-slot="sparkline-stat-marker"
							className="pointer-events-none absolute inset-0"
							style={{ x: markerTranslate }}
						>
							<span
								className={cn(
									"absolute top-0 left-0 h-full w-px -translate-x-1/2 bg-current transition-opacity duration-150 [mask-image:linear-gradient(to_bottom,transparent,black_30%,black_70%,transparent)] motion-reduce:transition-none",
									activeIndex === null ? "opacity-0" : "opacity-30",
								)}
							/>
							<motion.span
								className="absolute top-0 left-0 size-0"
								style={{ y: markerY }}
							>
								{/* The wrapper fades in once after the draw; the dot reacts to hover without that delay. */}
								<span
									className={cn(
										"absolute top-0 left-0 transition-[opacity,scale] delay-[640ms] duration-300 ease-[cubic-bezier(0.23,1,0.32,1)] motion-reduce:transition-none",
										drawn ? "opacity-100" : "scale-50 opacity-0",
									)}
								>
									<span
										className={cn(
											"absolute size-2 -translate-x-1/2 -translate-y-1/2 rounded-full bg-current ring-2 ring-background transition-[scale,box-shadow] duration-150 ease-[cubic-bezier(0.23,1,0.32,1)] motion-reduce:transition-none",
											activeIndex !== null &&
												"scale-125 shadow-[0_0_0_5px_color-mix(in_oklab,currentColor_18%,transparent)] motion-reduce:scale-100",
										)}
									/>
								</span>
							</motion.span>
						</motion.div>
					</>
				) : (
					<div className="absolute inset-0 flex items-center justify-center rounded-lg border border-border/70 border-dashed text-muted-foreground text-xs">
						No data yet
					</div>
				)}
			</div>
		</figure>
	);
}

export default SparklineStat;
