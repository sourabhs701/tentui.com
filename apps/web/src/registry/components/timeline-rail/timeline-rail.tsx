"use client";

import {
	motion,
	useMotionValue,
	useMotionValueEvent,
	useReducedMotion,
	useSpring,
} from "motion/react";
import {
	Children,
	type ComponentProps,
	type ComponentType,
	createContext,
	Fragment,
	isValidElement,
	type KeyboardEvent,
	type ReactElement,
	type ReactNode,
	type RefObject,
	useCallback,
	useContext,
	useEffect,
	useId,
	useLayoutEffect,
	useRef,
	useState,
} from "react";

import { cn } from "@/lib/utils";

// The spine is a single bar scaled on Y from its top. Its fill is the
// distance, in px, from the first node's centre down to a "reading line" in
// the scroll viewport, so it reads 0 before the list reaches the line and the
// full rail once the last node has passed it. A light, overdamped spring lags
// fast scrolls a little; each node lights up the frame the visible fill
// reaches its centre.

/** Lags fast scrolls slightly and never overshoots (damping ratio ~1.4). */
const FILL_SPRING = { stiffness: 200, damping: 40 } as const;
/** Node activation: 0.8 to 1 on a critically damped spring, no overshoot. */
const NODE_SPRING = { type: "spring", duration: 0.35, bounce: 0 } as const;
const ENTER_EASE = [0.23, 1, 0.32, 1] as const;
/**
 * Px the fill may sit outside the rail, and below the next event in
 * controlled mode. Wider than the spring's settle tolerance, so a fill
 * resting just short of a node never lights it.
 */
const MARGIN = 8;
/** Ms without a scroll event that ends a scroll started by a node press. */
const SETTLE_MS = 150;

export interface TimelineRailProps
	extends Omit<ComponentProps<"div">, "children" | "ref"> {
	/** `TimelineRail.Event` elements, in chronological order. */
	children?: ReactNode;
	/**
	 * Controlled index of the current event, or `-1` for none. The spine
	 * still follows scrolling, but only within this event's stretch of rail.
	 */
	activeIndex?: number;
	/**
	 * Called with the event the reader has scrolled to (`-1` before the
	 * first), and with an event's index when its node is pressed.
	 */
	onActiveChange?: (index: number) => void;
	/** Alternate events left and right of a centred spine once the rail is at least 36rem wide. */
	alternate?: boolean;
	/** Make nodes buttons that scroll their event to the reading line. */
	interactive?: boolean;
	/**
	 * Where the reading line sits in the scroll viewport, from 0 (top) to 1
	 * (bottom). Near the end of the scroll it eases down to the bottom edge,
	 * so the last event can always be reached.
	 */
	anchor?: number;
	/**
	 * The element that scrolls the rail. Defaults to the nearest scrolling
	 * ancestor, or the page.
	 */
	scrollContainer?: RefObject<HTMLElement | null>;
	/** Shown in place of the rail when there are no events. */
	empty?: ReactNode;
}

export interface TimelineRailEventProps
	extends Omit<ComponentProps<"li">, "title" | "children"> {
	/** Visible timestamp, such as "Mar 2026". */
	time: ReactNode;
	/** Machine-readable date for the `<time>` element, such as "2026-03". */
	dateTime?: string;
	/** Event title. */
	title: ReactNode;
	/** Optional icon drawn inside the node, such as a Lucide icon. */
	icon?: ComponentType<{ className?: string }>;
	/** Optional body text or content. */
	children?: ReactNode;
}

type Rail = { top: number; length: number };

type RailContextValue = {
	count: number;
	alternate: boolean;
	interactive: boolean;
	reduced: boolean;
	/** Last event the visible spine has reached, or -1. */
	reached: number;
	/** The event marked `aria-current`, or -1. */
	current: number;
	focusIndex: number;
	scroller: HTMLElement | null;
	baseId: string;
	registerNode: (index: number, node: HTMLElement | null) => void;
	registerButton: (index: number, node: HTMLButtonElement | null) => void;
	select: (index: number) => void;
	onNodeKeyDown: (index: number, event: KeyboardEvent<HTMLElement>) => void;
	onNodeFocus: (index: number) => void;
};

const RailContext = createContext<RailContextValue | null>(null);
const IndexContext = createContext(-1);

function useRail() {
	const context = useContext(RailContext);
	if (!context)
		throw new Error("TimelineRail.Event must be rendered inside TimelineRail.");
	return context;
}

const clamp = (value: number, min: number, max: number) =>
	Math.min(max, Math.max(min, value));

/** Elements among `children`, with fragments opened, so each event gets its own index. */
function flattenEvents(children: ReactNode): ReactElement[] {
	return Children.toArray(children).flatMap((child) => {
		if (!isValidElement(child)) return [];
		if (child.type === Fragment)
			return flattenEvents((child.props as { children?: ReactNode }).children);
		return [child];
	});
}

/** `node`'s top within `root`, in layout px, ignoring transforms and zoom. */
function offsetWithin(node: HTMLElement, root: HTMLElement) {
	let top = 0;
	let element: HTMLElement | null = node;
	while (element && element !== root) {
		top += element.offsetTop;
		const parent = element.offsetParent as HTMLElement | null;
		// An offset parent outside the root: fall back to the client rects.
		if (parent && !root.contains(parent) && parent !== root)
			return (
				node.getBoundingClientRect().top - root.getBoundingClientRect().top
			);
		element = parent;
	}
	return top;
}

/** Nearest ancestor that actually scrolls on Y, or null for the page. */
function findScroller(node: HTMLElement): HTMLElement | null {
	let element = node.parentElement;
	while (element && element !== document.body) {
		const { overflowY } = getComputedStyle(element);
		if (
			/(auto|scroll|overlay)/.test(overflowY) &&
			element.scrollHeight > element.clientHeight
		)
			return element;
		element = element.parentElement;
	}
	return null;
}

function TimelineRailRoot({
	children,
	activeIndex,
	onActiveChange,
	alternate = false,
	interactive = true,
	anchor = 0.5,
	scrollContainer,
	empty = "No events yet.",
	className,
	"aria-label": ariaLabel = "Timeline",
	...props
}: TimelineRailProps) {
	const events = flattenEvents(children);
	const count = events.length;
	const controlled = activeIndex !== undefined;
	const baseId = useId();
	const prefersReduced = useReducedMotion() ?? false;
	// The server cannot know the preference, so the first client render must
	// match its HTML; the preference applies from the next one.
	const [hydrated, setHydrated] = useState(false);
	useEffect(() => setHydrated(true), []);
	const reduced = hydrated && prefersReduced;

	const rootRef = useRef<HTMLDivElement>(null);
	/** The element that scrolls the rail, or null for the page. */
	const scrollerRef = useRef<HTMLElement | null>(null);
	const fillRef = useRef<HTMLDivElement>(null);
	const nodeRefs = useRef<Array<HTMLElement | null>>([]);
	const buttonRefs = useRef<Array<HTMLButtonElement | null>>([]);
	/** Each node's centre, in px down the rail from the first one. */
	const offsetsRef = useRef<number[]>([]);
	const railRef = useRef<Rail>({ top: 0, length: 0 });
	const frameRef = useRef(0);
	const settleRef = useRef(0);
	const measuredRef = useRef(false);
	/** Index reported last through `onActiveChange`. */
	const emittedRef = useRef<number | null>(null);
	/** A node press scrolling to its event: indices on the way are not reported. */
	const pendingRef = useRef<number | null>(null);

	const [rail, setRail] = useState<Rail | null>(null);
	const [scroller, setScroller] = useState<HTMLElement | null>(null);
	const [reached, setReached] = useState(-1);
	const reachedRef = useRef(-1);
	const [focusIndex, setFocusIndex] = useState(0);
	const [announcement, setAnnouncement] = useState("");

	const raw = useMotionValue(-MARGIN);
	const smooth = useSpring(raw, FILL_SPRING);

	const latest = useRef({
		activeIndex,
		onActiveChange,
		anchor,
		reduced,
		scrollContainer,
	});
	latest.current = {
		activeIndex,
		onActiveChange,
		anchor,
		reduced,
		scrollContainer,
	};

	const paint = useCallback((fill: number) => {
		const { length } = railRef.current;
		const fillNode = fillRef.current;
		if (fillNode)
			fillNode.style.transform = `scaleY(${length > 0 ? clamp(fill / length, 0, 1) : 0})`;
		let next = -1;
		offsetsRef.current.forEach((offset, index) => {
			if (fill >= offset - 0.5) next = index;
		});
		if (next !== reachedRef.current) {
			reachedRef.current = next;
			setReached(next);
		}
	}, []);

	useMotionValueEvent(smooth, "change", (value) => {
		if (!latest.current.reduced) paint(value);
	});
	useMotionValueEvent(raw, "change", (value) => {
		if (latest.current.reduced) paint(value);
	});

	/** The reading line, in client px from the top of the window. */
	const readingLine = useCallback(() => {
		const element = scrollerRef.current;
		const ratio = clamp(latest.current.anchor, 0, 1);
		let top = 0;
		let height = window.innerHeight;
		let remaining =
			document.documentElement.scrollHeight - height - window.scrollY;
		// Client px per scroll px, under any zoom or scale on the scroller.
		let scale = 1;
		if (element) {
			const view = element.getBoundingClientRect();
			scale = element.offsetHeight > 0 ? view.height / element.offsetHeight : 1;
			top = view.top + element.clientTop * scale;
			height = element.clientHeight;
			remaining = element.scrollHeight - height - element.scrollTop;
		}
		// Over the last stretch of scroll the line eases from the anchor down
		// to the bottom edge, so events that can never scroll up to the
		// anchor still light up when the reader reaches the end.
		const tail = height * (1 - ratio);
		const lift = tail > 0 ? clamp(1 - remaining / tail, 0, 1) : 1;
		return { line: top + (height * ratio + lift * tail) * scale, element };
	}, []);

	const update = useCallback(() => {
		frameRef.current = 0;
		const root = rootRef.current;
		if (!root || !measuredRef.current) return;
		const { top: railTop, length } = railRef.current;
		const offsets = offsetsRef.current;
		const { line } = readingLine();
		const box = root.getBoundingClientRect();
		// Client px per layout px, under any zoom or scale on an ancestor.
		const scale = root.offsetHeight > 0 ? box.height / root.offsetHeight : 1;
		const distance = (line - box.top) / (scale || 1) - root.clientTop - railTop;

		// The event the reader has scrolled to, before any clamping.
		let scrolled = -1;
		offsets.forEach((offset, index) => {
			if (distance >= offset - 0.5) scrolled = index;
		});

		const { activeIndex, onActiveChange } = latest.current;
		let fill = clamp(distance, -MARGIN, length + MARGIN);
		if (activeIndex !== undefined) {
			// Controlled: follow the scroll within the active event's stretch.
			const index = clamp(Math.round(activeIndex), -1, offsets.length - 1);
			const low = index < 0 ? -MARGIN : offsets[index];
			const high =
				index + 1 < offsets.length
					? offsets[index + 1] - MARGIN
					: length + MARGIN;
			fill = clamp(fill, low, Math.max(low, high));
		}
		raw.set(fill);

		if (pendingRef.current !== null && scrolled === pendingRef.current)
			pendingRef.current = null;
		if (emittedRef.current === null) {
			emittedRef.current = scrolled;
		} else if (pendingRef.current === null && scrolled !== emittedRef.current) {
			emittedRef.current = scrolled;
			onActiveChange?.(scrolled);
		}
	}, [raw, readingLine]);

	const schedule = useCallback(() => {
		if (!frameRef.current) frameRef.current = requestAnimationFrame(update);
	}, [update]);

	// Layout offsets, not client rects, so a zoomed or scaled ancestor does
	// not skew the rail: the spine is positioned in the root's own px.
	const measure = useCallback(() => {
		const root = rootRef.current;
		if (!root) return;
		const centers = nodeRefs.current
			.slice(0, count)
			.map((node) =>
				node ? offsetWithin(node, root) + node.offsetHeight / 2 : 0,
			);
		const first = centers[0] ?? 0;
		const next: Rail = {
			top: first,
			length: Math.max(0, (centers[centers.length - 1] ?? first) - first),
		};
		offsetsRef.current = centers.map((center) => center - first);
		railRef.current = next;
		setRail((previous) =>
			previous &&
			Math.abs(previous.top - next.top) < 0.5 &&
			Math.abs(previous.length - next.length) < 0.5
				? previous
				: next,
		);
	}, [count]);

	// The scroller is found again whenever the rail resizes, so a panel that
	// only starts to overflow once its events load is picked up.
	const detect = useCallback(() => {
		const root = rootRef.current;
		if (!root) return;
		const element =
			latest.current.scrollContainer?.current ?? findScroller(root);
		if (element === scrollerRef.current) return;
		scrollerRef.current = element;
		setScroller(element);
	}, []);

	// Measure the rail and place the fill without animating before the first
	// paint, then keep both in step with size changes.
	useLayoutEffect(() => {
		const root = rootRef.current;
		if (!root) return;
		detect();
		measure();
		measuredRef.current = true;
		update();
		if (frameRef.current) cancelAnimationFrame(frameRef.current);
		frameRef.current = 0;
		smooth.jump(raw.get());
		paint(raw.get());

		const onResize = () => {
			detect();
			measure();
			schedule();
		};
		window.addEventListener("resize", onResize);
		const observer = new ResizeObserver(onResize);
		observer.observe(root);
		return () => {
			window.removeEventListener("resize", onResize);
			observer.disconnect();
			cancelAnimationFrame(frameRef.current);
			frameRef.current = 0;
		};
	}, [detect, measure, update, schedule, paint, raw, smooth]);

	// Follow the scroller, or the page when there is none.
	useLayoutEffect(() => {
		const target: HTMLElement | Window = scroller ?? window;
		const onScroll = () => {
			schedule();
			window.clearTimeout(settleRef.current);
			settleRef.current = window.setTimeout(() => {
				pendingRef.current = null;
				schedule();
			}, SETTLE_MS);
		};
		target.addEventListener("scroll", onScroll, { passive: true });
		const observer = new ResizeObserver(() => schedule());
		if (scroller) observer.observe(scroller);
		schedule();
		return () => {
			target.removeEventListener("scroll", onScroll);
			observer.disconnect();
			window.clearTimeout(settleRef.current);
		};
	}, [scroller, schedule]);

	// A new scroll container prop is looked up on the next commit.
	// biome-ignore lint/correctness/useExhaustiveDependencies: re-detect when the prop changes.
	useLayoutEffect(() => {
		detect();
	}, [scrollContainer, detect]);

	// A new controlled index, anchor, or motion preference repaints the fill.
	// biome-ignore lint/correctness/useExhaustiveDependencies: repaint when these props change.
	useEffect(() => {
		schedule();
	}, [activeIndex, anchor, schedule]);

	useEffect(() => {
		paint(reduced ? raw.get() : smooth.get());
	}, [reduced, paint, raw, smooth]);

	// Keep the roving tab stop on an event that exists.
	useEffect(() => {
		if (focusIndex > count - 1) setFocusIndex(Math.max(0, count - 1));
	}, [count, focusIndex]);

	const registerNode = useCallback(
		(index: number, node: HTMLElement | null) => {
			nodeRefs.current[index] = node;
		},
		[],
	);
	const registerButton = useCallback(
		(index: number, node: HTMLButtonElement | null) => {
			buttonRefs.current[index] = node;
		},
		[],
	);

	const select = useCallback(
		(index: number) => {
			const node = nodeRefs.current[index];
			const root = rootRef.current;
			if (!node || !root) return;
			setFocusIndex(index);
			const title = root.querySelector(
				`#${CSS.escape(`${baseId}-title-${index}`)}`,
			)?.textContent;
			setAnnouncement(
				`Event ${index + 1} of ${count}${title ? `: ${title}` : ""}`,
			);
			if (emittedRef.current !== index) {
				emittedRef.current = index;
				latest.current.onActiveChange?.(index);
			}

			// Scroll the node to the reading line, which reaches its event.
			const { element } = readingLine();
			const { anchor, reduced } = latest.current;
			const box = node.getBoundingClientRect();
			let target = window.innerHeight * clamp(anchor, 0, 1);
			// Client px per scroll px, under any zoom or scale on the scroller.
			let scale = 1;
			if (element) {
				const view = element.getBoundingClientRect();
				scale =
					element.offsetHeight > 0 ? view.height / element.offsetHeight : 1;
				target =
					view.top +
					(element.clientTop + element.clientHeight * clamp(anchor, 0, 1)) *
						scale;
			}
			// A few px past the line, so the settled fill is clearly past the node.
			const delta =
				(box.top + box.height / 2 - target) / (scale || 1) + MARGIN / 2;
			if (Math.abs(delta) < 1) return;
			pendingRef.current = index;
			(element ?? window).scrollBy({
				top: delta,
				behavior: reduced ? "instant" : "smooth",
			});
			// Clears the jump even if the scroller cannot move at all; scroll
			// events on the way keep pushing it back.
			window.clearTimeout(settleRef.current);
			settleRef.current = window.setTimeout(() => {
				pendingRef.current = null;
				schedule();
			}, SETTLE_MS);
		},
		[baseId, count, readingLine, schedule],
	);

	const onNodeKeyDown = useCallback(
		(index: number, event: KeyboardEvent<HTMLElement>) => {
			let next: number | null = null;
			if (event.key === "ArrowDown") next = Math.min(count - 1, index + 1);
			else if (event.key === "ArrowUp") next = Math.max(0, index - 1);
			else if (event.key === "Home") next = 0;
			else if (event.key === "End") next = count - 1;
			if (next === null) return;
			event.preventDefault();
			setFocusIndex(next);
			buttonRefs.current[next]?.focus();
		},
		[count],
	);

	const current = controlled
		? clamp(Math.round(activeIndex), -1, count - 1)
		: reached;

	const context: RailContextValue = {
		count,
		alternate,
		interactive,
		reduced,
		reached,
		current,
		focusIndex,
		scroller,
		baseId,
		registerNode,
		registerButton,
		select,
		onNodeKeyDown,
		onNodeFocus: setFocusIndex,
	};

	return (
		<div
			ref={rootRef}
			data-slot="timeline-rail"
			data-alternate={alternate || undefined}
			className={cn(
				"@container relative w-full text-sm [--timeline-rail-accent:var(--color-foreground)]",
				className,
			)}
			{...props}
		>
			{count === 0 ? (
				<p
					data-slot="timeline-rail-empty"
					className="rounded-xl border border-border border-dashed px-6 py-10 text-center text-muted-foreground"
				>
					{empty}
				</p>
			) : (
				<>
					<div
						aria-hidden="true"
						data-slot="timeline-rail-spine"
						className={cn(
							"pointer-events-none absolute left-3.5 w-0.5 -translate-x-1/2 overflow-hidden rounded-full bg-border",
							alternate && "@xl:left-1/2",
							!rail && "opacity-0",
						)}
						style={rail ? { top: rail.top, height: rail.length } : undefined}
					>
						<div
							ref={fillRef}
							data-slot="timeline-rail-fill"
							className="absolute inset-0 origin-top bg-(--timeline-rail-accent) will-change-transform"
							style={{ transform: "scaleY(0)" }}
						/>
					</div>
					<ol aria-label={ariaLabel} className="relative flex flex-col">
						<RailContext.Provider value={context}>
							{events.map((event, index) => (
								<IndexContext.Provider key={event.key ?? index} value={index}>
									{event}
								</IndexContext.Provider>
							))}
						</RailContext.Provider>
					</ol>
				</>
			)}
			<span aria-live="polite" className="sr-only">
				{announcement}
			</span>
		</div>
	);
}

export function TimelineRailEvent({
	time,
	dateTime,
	title,
	icon: Icon,
	children,
	className,
	...props
}: TimelineRailEventProps) {
	const rail = useRail();
	const index = useContext(IndexContext);
	const itemRef = useRef<HTMLLIElement>(null);
	const [seen, setSeen] = useState(false);
	const { scroller, reduced, alternate, interactive } = rail;

	// Fade and rise once, the first time the event scrolls into view.
	useEffect(() => {
		const item = itemRef.current;
		if (!item || seen) return;
		const observer = new IntersectionObserver(
			(entries) => {
				if (entries.some((entry) => entry.isIntersecting)) {
					setSeen(true);
					observer.disconnect();
				}
			},
			{ root: scroller, rootMargin: "0px 0px -6% 0px" },
		);
		observer.observe(item);
		return () => observer.disconnect();
	}, [scroller, seen]);

	const reachedNode = index <= rail.reached;
	const isCurrent = index === rail.current;
	const flip = alternate && index % 2 === 1;
	const titleId = `${rail.baseId}-title-${index}`;
	const timeId = `${rail.baseId}-time-${index}`;
	const visible = seen || reduced;
	const enter = {
		initial: false,
		animate: visible
			? { opacity: 1, transform: "translateY(0px)" }
			: { opacity: 0, transform: "translateY(8px)" },
		transition: { duration: reduced ? 0 : 0.45, ease: ENTER_EASE },
	} as const;

	const nodeFace = (
		<motion.span
			initial={false}
			animate={{ scale: reachedNode || reduced ? 1 : 0.8 }}
			transition={reduced ? { duration: 0 } : NODE_SPRING}
			className={cn(
				"relative grid place-items-center rounded-full border transition-[background-color,border-color,color,box-shadow] duration-200 ease-out motion-reduce:transition-none",
				Icon ? "size-7" : "size-3",
				reachedNode
					? "border-(--timeline-rail-accent) bg-(--timeline-rail-accent) text-background"
					: cn(
							"border-border bg-background text-muted-foreground",
							Icon ? "border" : "border-2",
						),
				isCurrent &&
					"shadow-[0_0_0_4px_color-mix(in_oklab,var(--timeline-rail-accent)_14%,transparent)]",
			)}
		>
			{Icon && <Icon aria-hidden="true" className="size-3.5" />}
		</motion.span>
	);

	return (
		<li
			ref={itemRef}
			data-slot="timeline-rail-event"
			data-state={isCurrent ? "current" : reachedNode ? "reached" : "upcoming"}
			aria-current={isCurrent ? "step" : undefined}
			className={cn(
				"relative grid grid-cols-[1.75rem_minmax(0,1fr)] gap-x-3 pb-8 last:pb-0",
				alternate &&
					"@xl:grid-cols-[minmax(0,1fr)_1.75rem_minmax(0,1fr)] @xl:gap-x-5",
				className,
			)}
			{...props}
		>
			<div
				ref={(node) => rail.registerNode(index, node)}
				className={cn(
					"col-start-1 row-start-1 flex h-5 items-center justify-center",
					alternate && "@xl:col-start-2 @xl:h-6",
				)}
			>
				{interactive ? (
					<button
						ref={(node) => rail.registerButton(index, node)}
						type="button"
						tabIndex={index === rail.focusIndex ? 0 : -1}
						aria-labelledby={`${titleId} ${timeId}`}
						onClick={() => rail.select(index)}
						onKeyDown={(event) => rail.onNodeKeyDown(index, event)}
						onFocus={() => rail.onNodeFocus(index)}
						data-slot="timeline-rail-node"
						className="group/node relative grid size-7 shrink-0 cursor-pointer place-items-center rounded-full outline-none transition-transform duration-150 ease-out [-webkit-tap-highlight-color:transparent] focus-visible:ring-2 focus-visible:ring-ring/70 focus-visible:ring-offset-2 focus-visible:ring-offset-background active:scale-[0.94] motion-reduce:transition-none"
					>
						{nodeFace}
					</button>
				) : (
					<span
						data-slot="timeline-rail-node"
						className="grid size-7 shrink-0 place-items-center"
					>
						{nodeFace}
					</span>
				)}
			</div>
			<motion.time
				{...enter}
				id={timeId}
				dateTime={dateTime}
				data-slot="timeline-rail-time"
				className={cn(
					"col-start-2 row-start-1 block text-muted-foreground text-xs tabular-nums leading-5",
					alternate &&
						(flip
							? "@xl:col-start-3 @xl:leading-6"
							: "@xl:col-start-1 @xl:text-right @xl:leading-6"),
				)}
			>
				{time}
			</motion.time>
			<motion.div
				{...enter}
				data-slot="timeline-rail-content"
				className={cn(
					"col-start-2 row-start-2 min-w-0 pt-0.5",
					alternate &&
						(flip
							? "@xl:col-start-1 @xl:row-start-1 @xl:pt-0 @xl:text-right"
							: "@xl:col-start-3 @xl:row-start-1 @xl:pt-0"),
				)}
			>
				<p
					id={titleId}
					className={cn(
						"font-medium text-[0.9375rem] leading-6 tracking-[-0.01em] transition-colors duration-200 motion-reduce:transition-none",
						reachedNode ? "text-foreground" : "text-foreground/70",
					)}
				>
					{title}
				</p>
				{children != null && (
					<div className="mt-1 text-pretty text-muted-foreground leading-relaxed">
						{children}
					</div>
				)}
			</motion.div>
		</li>
	);
}

/**
 * A vertical event timeline whose spine fills as the reader scrolls. Compose
 * it from `TimelineRail.Event` (or `TimelineRailEvent`) children.
 */
export const TimelineRail = Object.assign(TimelineRailRoot, {
	Event: TimelineRailEvent,
});

export default TimelineRail;
