"use client";

import {
	type AnimationPlaybackControls,
	animate,
	type MotionValue,
	motion,
	useInView,
	useMotionValue,
	useReducedMotion,
	useTransform,
} from "motion/react";
import {
	type ComponentProps,
	type CSSProperties,
	type MouseEvent,
	type PointerEvent,
	type Ref,
	type RefObject,
	useCallback,
	useEffect,
	useLayoutEffect,
	useRef,
	useState,
} from "react";

import { cn } from "@/lib/utils";

export type HighlightInkTrigger = "inView" | "hover" | "manual";

export interface HighlightInkProps
	extends Omit<ComponentProps<"mark">, "color"> {
	/** What starts the sweep: entering the viewport, pointer hover, or the `active` prop. Defaults to `"inView"`. */
	trigger?: HighlightInkTrigger;
	/** Controlled state for `trigger="manual"`: `true` sweeps the ink in, `false` lifts it back out. */
	active?: boolean;
	/** Replay the sweep each time the text re-enters the viewport. Only applies to `trigger="inView"`. Defaults to `false`. */
	repeat?: boolean;
	/** Any CSS color for the ink band. Sets `--highlight-ink-color`; defaults to a marker yellow. */
	color?: string;
	/** Sweep duration in milliseconds for a single line. Longer text gets a little more time. Defaults to `650`. */
	duration?: number;
	/** Delay in milliseconds before the sweep starts from rest. Defaults to `0`. */
	delay?: number;
	/** Classes applied to every ink band segment, such as a custom radius or opacity. */
	inkClassName?: string;
}

type InkSegment = {
	key: string;
	left: number;
	top: number;
	width: number;
	height: number;
	/** Where this line starts and ends along the whole sweep, from 0 to 1. */
	start: number;
	end: number;
	tilt: number;
};

/** How far the band reaches past the glyphs on each side, in em. */
const BLEED_X = 0.16;
/** Share of the line box left clear above the band, so it sits low like a marker. */
const TOP_INSET = 0.12;
/** Retracting is quicker than inking: the system responds, the hand draws. */
const RETRACT_RATIO = 0.6;
/** Small, deterministic per-line tilts so wrapped lines look hand-laid. */
const LINE_TILTS = [-0.5, 0.35, -0.25, 0.45, -0.4];

// A band with softly uneven top and bottom edges. It stretches with the line,
// so the wobble stays gentle at any width.
const INK_MASK = `url("data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' viewBox='0 0 100 20' preserveAspectRatio='none'%3E%3Cpath d='M0 3.2C12 1.4 24 3.6 38 2.3S64 1 78 2.7 94 1.9 100 2.5V18C88 19.3 74 17.4 60 18.7S34 19.5 20 17.9 6 18.9 0 17.7Z'/%3E%3C/svg%3E")`;

// Ink pools where the nib lands and lifts, and runs a touch thinner between.
const INK_FILL =
	"linear-gradient(90deg, var(--highlight-ink-color) 0%, color-mix(in oklab, var(--highlight-ink-color) 84%, transparent) 22%, color-mix(in oklab, var(--highlight-ink-color) 90%, transparent) 72%, var(--highlight-ink-color) 100%)";

function measureSegments(mark: HTMLElement, anchor: HTMLElement) {
	const origin = anchor.getBoundingClientRect();
	const fontSize = Number.parseFloat(getComputedStyle(mark).fontSize) || 16;
	const bleed = fontSize * BLEED_X;

	// One rect per line fragment; merge any that share a line (bidi runs).
	const lines: DOMRect[] = [];
	for (const rect of Array.from(mark.getClientRects())) {
		if (rect.width < 0.5 || rect.height < 0.5) continue;
		const sameLine = lines.find(
			(line) => Math.abs(line.top - rect.top) < rect.height / 2,
		);
		if (sameLine) {
			const left = Math.min(sameLine.left, rect.left);
			const right = Math.max(sameLine.right, rect.right);
			sameLine.x = left;
			sameLine.width = right - left;
		} else {
			lines.push(DOMRect.fromRect(rect));
		}
	}

	const total = lines.reduce((sum, line) => sum + line.width, 0);
	let covered = 0;

	return lines.map((line, index): InkSegment => {
		const start = total ? covered / total : 0;
		covered += line.width;
		const top = line.top + line.height * TOP_INSET;

		return {
			key: `${index}`,
			left: Math.round((line.left - origin.left - bleed) * 10) / 10,
			top: Math.round((top - origin.top) * 10) / 10,
			width: Math.round((line.width + bleed * 2) * 10) / 10,
			height: Math.round((line.bottom - top) * 10) / 10,
			start,
			end: total ? covered / total : 1,
			tilt: LINE_TILTS[index % LINE_TILTS.length] ?? 0,
		};
	});
}

function sameSegments(a: InkSegment[], b: InkSegment[]) {
	return (
		a.length === b.length &&
		a.every(
			(segment, index) =>
				segment.left === b[index]?.left &&
				segment.top === b[index]?.top &&
				segment.width === b[index]?.width &&
				segment.height === b[index]?.height,
		)
	);
}

function assignRef<T>(ref: Ref<T> | undefined, node: T | null) {
	if (typeof ref === "function") ref(node);
	else if (ref) (ref as RefObject<T | null>).current = node;
}

function InkBand({
	segment,
	progress,
	rtl,
	className,
}: {
	segment: InkSegment;
	progress: MotionValue<number>;
	rtl: boolean;
	className?: string;
}) {
	const reveal = useTransform(progress, [segment.start, segment.end], [0, 1]);
	const clipPath = useTransform(reveal, (value) => {
		const hidden = `${((1 - value) * 100).toFixed(2)}%`;
		return rtl
			? `inset(0 0 0 ${hidden} round 0.3em)`
			: `inset(0 ${hidden} 0 0 round 0.3em)`;
	});
	// A fully clipped, skewed band can still leave an antialiased hairline.
	const visibility = useTransform(reveal, (value) =>
		value > 0.001 ? "visible" : "hidden",
	);
	// The chisel tip leans into the stroke, then lies flat as the line lands.
	const skewX = useTransform(
		reveal,
		[0, 0.75, 1],
		rtl ? [9, 5, 0] : [-9, -5, 0],
	);

	return (
		<motion.span
			data-slot="highlight-ink-band"
			className={cn(
				"absolute -z-10 block rounded-[0.3em_0.18em_0.26em_0.14em] opacity-(--highlight-ink-opacity)",
				className,
			)}
			style={{
				left: segment.left,
				top: segment.top,
				width: segment.width,
				height: segment.height,
				backgroundImage: INK_FILL,
				maskImage: INK_MASK,
				maskSize: "100% 100%",
				maskRepeat: "no-repeat",
				WebkitMaskImage: INK_MASK,
				WebkitMaskSize: "100% 100%",
				WebkitMaskRepeat: "no-repeat",
				transformOrigin: rtl ? "right center" : "left center",
				rotate: segment.tilt,
				clipPath,
				skewX,
				visibility,
			}}
		/>
	);
}

export function HighlightInk({
	trigger = "inView",
	active = false,
	repeat = false,
	color,
	duration = 650,
	delay = 0,
	inkClassName,
	className,
	style,
	children,
	onClick,
	onPointerDown,
	onPointerEnter,
	onPointerLeave,
	ref,
	...props
}: HighlightInkProps) {
	const markRef = useRef<HTMLElement>(null);
	const anchorRef = useRef<HTMLSpanElement>(null);
	const controlsRef = useRef<AnimationPlaybackControls | null>(null);
	const [segments, setSegments] = useState<InkSegment[]>([]);
	const [rtl, setRtl] = useState(false);
	const [hovered, setHovered] = useState(false);
	// Read when a sweep starts, so re-measuring never restarts one in flight.
	const lineCountRef = useRef(1);
	const lastPointerTypeRef = useRef("");

	const progress = useMotionValue(0);
	const reducedMotion = useReducedMotion() ?? false;
	const inView = useInView(markRef, { once: !repeat, amount: 0.5 });

	const measure = useCallback(() => {
		const mark = markRef.current;
		const anchor = anchorRef.current;
		if (!mark || !anchor) return;
		const next = measureSegments(mark, anchor);
		lineCountRef.current = Math.max(1, next.length);
		setSegments((current) => (sameSegments(current, next) ? current : next));
		setRtl(getComputedStyle(mark).direction === "rtl");
	}, []);

	// Re-measure when the content or its styling changes; resizes and font
	// loads are picked up below.
	// biome-ignore lint/correctness/useExhaustiveDependencies: these props change the rendered line boxes.
	useLayoutEffect(measure, [measure, children, className, style]);

	useEffect(() => {
		const block = markRef.current?.parentElement;
		if (!block) return;
		// Inline boxes don't report resizes, so watch the block they wrap in.
		const observer = new ResizeObserver(measure);
		observer.observe(block);
		document.fonts?.addEventListener("loadingdone", measure);
		return () => {
			observer.disconnect();
			document.fonts?.removeEventListener("loadingdone", measure);
		};
	}, [measure]);

	const sweep = useCallback(
		(to: 0 | 1) => {
			controlsRef.current?.stop();
			const from = progress.get();
			if (reducedMotion) {
				progress.jump(to);
				return;
			}
			if (Math.abs(to - from) < 0.001) return;
			// Each extra line earns a little more time, so long copy isn't rushed.
			const base =
				(duration / 1000) * Math.min(2, 1 + (lineCountRef.current - 1) * 0.4);
			// A zero-bounce spring keeps its velocity when a hover reverses it
			// mid-stroke, so the ink retreats from where it is instead of snapping.
			controlsRef.current = animate(progress, to, {
				type: "spring",
				bounce: 0,
				visualDuration: to === 1 ? base : base * RETRACT_RATIO,
				delay: to === 1 && from === 0 ? delay / 1000 : 0,
			});
		},
		[delay, duration, progress, reducedMotion],
	);

	useEffect(() => () => controlsRef.current?.stop(), []);

	const target =
		trigger === "manual"
			? active
			: trigger === "hover"
				? hovered
				: inView || reducedMotion;

	useEffect(() => {
		if (target) {
			sweep(1);
		} else if (trigger === "inView") {
			// Only reached with `repeat`: reset out of sight so the next entry replays.
			controlsRef.current?.stop();
			progress.jump(0);
		} else {
			sweep(0);
		}
	}, [target, trigger, sweep, progress]);

	const setMarkRef = useCallback(
		(node: HTMLElement | null) => {
			markRef.current = node;
			assignRef(ref, node);
		},
		[ref],
	);

	const handlePointerDown = (event: PointerEvent<HTMLElement>) => {
		onPointerDown?.(event);
		lastPointerTypeRef.current = event.pointerType;
	};

	const handlePointerEnter = (event: PointerEvent<HTMLElement>) => {
		onPointerEnter?.(event);
		if (trigger === "hover" && event.pointerType !== "touch") setHovered(true);
	};

	const handlePointerLeave = (event: PointerEvent<HTMLElement>) => {
		onPointerLeave?.(event);
		if (trigger === "hover" && event.pointerType !== "touch") setHovered(false);
	};

	// Touch has no hover: a tap toggles the ink. Click never fires for a
	// swipe that turns into a scroll, so scrolling past leaves it alone.
	const handleClick = (event: MouseEvent<HTMLElement>) => {
		onClick?.(event);
		if (trigger === "hover" && lastPointerTypeRef.current === "touch") {
			setHovered((current) => !current);
		}
	};

	return (
		<mark
			ref={setMarkRef}
			data-slot="highlight-ink"
			data-trigger={trigger}
			data-state={target ? "on" : "off"}
			className={cn(
				"relative isolate bg-transparent text-inherit",
				"[--highlight-ink-color:var(--color-yellow-300)] [--highlight-ink-opacity:1] dark:[--highlight-ink-opacity:0.42]",
				className,
			)}
			style={
				color
					? ({ "--highlight-ink-color": color, ...style } as CSSProperties)
					: style
			}
			onClick={handleClick}
			onPointerDown={handlePointerDown}
			onPointerEnter={handlePointerEnter}
			onPointerLeave={handlePointerLeave}
			{...props}
		>
			<span
				ref={anchorRef}
				aria-hidden="true"
				className="pointer-events-none absolute select-none"
			>
				{segments.map((segment) => (
					<InkBand
						key={segment.key}
						segment={segment}
						progress={progress}
						rtl={rtl}
						className={inkClassName}
					/>
				))}
			</span>
			{children}
		</mark>
	);
}

export default HighlightInk;
