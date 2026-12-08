"use client";

import { useTiks } from "@rexa-developer/tiks/react";
import {
	AnimatePresence,
	type AnimationPlaybackControls,
	animate,
	type MotionValue,
	motion,
	useMotionValue,
	useReducedMotion,
} from "motion/react";
import {
	type KeyboardEvent,
	type MouseEvent,
	type ReactNode,
	type Ref,
	type RefObject,
	useCallback,
	useEffect,
	useId,
	useImperativeHandle,
	useLayoutEffect,
	useRef,
	useState,
} from "react";
import { createPortal } from "react-dom";
import { useWebHaptics } from "web-haptics/react";

import { cn } from "@/lib/utils";

// Motion.
/** The spotlight glides between targets on this spring, so the hole never cross-fades. */
const GLIDE_SPRING = { type: "spring", stiffness: 300, damping: 34 } as const;
/**
 * The card grows out of the spotlight on a short, critically damped spring, so
 * it settles without overshooting.
 */
const CARD_SPRING = { type: "spring", stiffness: 420, damping: 40 } as const;
/** Step content slides this far, in px, in the direction of travel. */
const CONTENT_SLIDE = 12;
const CONTENT_FADE = { duration: 0.18, ease: [0.23, 1, 0.32, 1] } as const;
const OVERLAY_FADE = { duration: 0.2, ease: [0.23, 1, 0.32, 1] } as const;

// Layout.
/** Gap between the spotlight and the card, in px. */
const CARD_GAP = 12;
/** Space the card keeps from the edges of the viewport or container, in px. */
const EDGE_MARGIN = 12;

const FOCUSABLE =
	"a[href], button:not([disabled]), input:not([disabled]), select:not([disabled]), textarea:not([disabled]), [tabindex]:not([tabindex='-1'])";

const isDev = process.env.NODE_ENV !== "production";

/** A CSS selector, an element, or a ref to the element a step spotlights. */
export type CoachTourTarget =
	| string
	| HTMLElement
	| RefObject<HTMLElement | null>
	| null;

/**
 * Which side of the target the card sits on. `auto` prefers below, flips above
 * when there is no room, and moves beside targets too tall for either.
 */
export type CoachTourPlacement = "auto" | "top" | "bottom" | "left" | "right";

export interface CoachTourStep {
	/** Selector, element, or ref of the element to spotlight. */
	target: CoachTourTarget;
	/** Step title. Labels the dialog and is announced on step change. */
	title: string;
	/** Step body. */
	body?: ReactNode;
	/** Card side for this step. Defaults to `auto`. */
	placement?: CoachTourPlacement;
}

export interface CoachTourLabels {
	next: string;
	back: string;
	skip: string;
	done: string;
}

export interface CoachTourHandle {
	/** Open the tour at `stepIndex` (default `0`). */
	start: (stepIndex?: number) => void;
	/** Close the tour without completing it. */
	close: () => void;
}

export interface CoachTourProps {
	/** Ordered steps. Each one spotlights the element matched by its `target`. */
	steps: CoachTourStep[];
	/** Controlled open state. */
	open?: boolean;
	/** Open state on mount, when uncontrolled. Opening on mount does not move focus. */
	defaultOpen?: boolean;
	onOpenChange?: (open: boolean) => void;
	/** Controlled step index. */
	stepIndex?: number;
	/** Step to show when an uncontrolled tour opens. */
	defaultStepIndex?: number;
	onStepChange?: (stepIndex: number) => void;
	/** Called when Done is pressed on the last step. */
	onComplete?: () => void;
	/** Called with the current step when the tour is skipped or dismissed. */
	onDismiss?: (stepIndex: number) => void;
	/** Space between the target and the edge of the spotlight, in px. */
	padding?: number;
	/** Corner radius of the spotlight, in px. */
	radius?: number;
	/** Dismiss the tour when the dimmed overlay is clicked. */
	dismissOnOverlayClick?: boolean;
	/** Dismiss the tour when Escape is pressed. */
	closeOnEscape?: boolean;
	/**
	 * Scope the tour to a positioned, non-scrolling element instead of the
	 * viewport. Targets are looked up inside it and the overlay is clipped to it.
	 */
	container?: RefObject<HTMLElement | null>;
	/** Light haptic tick on step change, on supported devices. */
	haptics?: boolean;
	/** Soft click on step change. */
	sound?: boolean;
	/** Button text, for localisation. */
	labels?: Partial<CoachTourLabels>;
	/** Class name for the tour card. */
	className?: string;
	/** Imperative handle exposing `start()` and `close()`. */
	ref?: Ref<CoachTourHandle>;
}

const DEFAULT_LABELS: CoachTourLabels = {
	next: "Next",
	back: "Back",
	skip: "Skip",
	done: "Done",
};

/**
 * The tour's coordinate space. `left` and `top` are viewport px; `width` and
 * `height` are local px, and `scale` converts viewport px to local px when the
 * container sits inside a transformed or zoomed ancestor.
 */
type Frame = {
	left: number;
	top: number;
	width: number;
	height: number;
	scale: number;
};
type Box = { x: number; y: number; w: number; h: number };
type Side = Exclude<CoachTourPlacement, "auto">;

const clamp = (value: number, min: number, max: number) =>
	Math.min(max, Math.max(min, value));

/** Ratio of an element's on-screen width to its layout width. */
function scaleOf(element: HTMLElement, rect: DOMRect) {
	const scale = element.offsetWidth > 0 ? rect.width / element.offsetWidth : 1;
	return Number.isFinite(scale) && scale > 0 ? scale : 1;
}

/** The viewport, or the container's padding box. */
function frameOf(container: HTMLElement | null): Frame {
	if (!container) {
		return {
			left: 0,
			top: 0,
			width: document.documentElement.clientWidth,
			height: window.innerHeight,
			scale: 1,
		};
	}
	const rect = container.getBoundingClientRect();
	const scale = scaleOf(container, rect);
	return {
		left: rect.left + container.clientLeft * scale,
		top: rect.top + container.clientTop * scale,
		width: container.clientWidth,
		height: container.clientHeight,
		scale,
	};
}

const isRendered = (element: Element) => element.getClientRects().length > 0;

/**
 * Finds a step's element. A selector takes its first rendered match, so
 * responsive duplicates work; detached or hidden elements count as missing.
 */
function resolveTarget(
	target: CoachTourTarget | undefined,
	scope: Document | Element,
): HTMLElement | null {
	let element: Element | null = null;
	if (typeof target === "string") {
		try {
			element =
				Array.from(scope.querySelectorAll(target)).find(isRendered) ?? null;
		} catch {
			element = null;
		}
	} else if (target instanceof HTMLElement) {
		element = target;
	} else if (target) {
		element = target.current;
	}
	if (!(element instanceof HTMLElement) || !element.isConnected) return null;
	return isRendered(element) ? element : null;
}

/**
 * Card side and position for a spotlight box inside a frame, plus the
 * transform origin that points back at the spotlight.
 */
function placeCard(
	hole: Box,
	card: { w: number; h: number },
	frame: Frame,
	placement: CoachTourPlacement,
): { side: Side; x: number; y: number; origin: string } {
	const below = frame.height - (hole.y + hole.h) - CARD_GAP - EDGE_MARGIN;
	const above = hole.y - CARD_GAP - EDGE_MARGIN;
	const right = frame.width - (hole.x + hole.w) - CARD_GAP - EDGE_MARGIN;
	const left = hole.x - CARD_GAP - EDGE_MARGIN;
	let side: Side;
	if (placement !== "auto") side = placement;
	else if (below >= card.h) side = "bottom";
	else if (above >= card.h) side = "top";
	// Too tall to sit above or below, like a sidebar: try beside it.
	else if (right >= card.w) side = "right";
	else if (left >= card.w) side = "left";
	else side = below >= above ? "bottom" : "top";

	const centerX = hole.x + hole.w / 2;
	const centerY = hole.y + hole.h / 2;
	const x =
		side === "right"
			? hole.x + hole.w + CARD_GAP
			: side === "left"
				? hole.x - CARD_GAP - card.w
				: centerX - card.w / 2;
	const y =
		side === "bottom"
			? hole.y + hole.h + CARD_GAP
			: side === "top"
				? hole.y - CARD_GAP - card.h
				: centerY - card.h / 2;
	const placed = {
		x: clamp(
			x,
			EDGE_MARGIN,
			Math.max(EDGE_MARGIN, frame.width - EDGE_MARGIN - card.w),
		),
		y: clamp(
			y,
			EDGE_MARGIN,
			Math.max(EDGE_MARGIN, frame.height - EDGE_MARGIN - card.h),
		),
	};
	// Grow out of the spotlight: the edge facing it, at the spotlight's center.
	const alongX = clamp(centerX - placed.x, 0, card.w);
	const alongY = clamp(centerY - placed.y, 0, card.h);
	const origin =
		side === "bottom"
			? `${alongX}px 0px`
			: side === "top"
				? `${alongX}px 100%`
				: side === "right"
					? `0px ${alongY}px`
					: `100% ${alongY}px`;
	return { side, origin, ...placed };
}

/** Makes everything but `keep` inert, so focus and clicks stay in the tour. */
function inertOthers(keep: Element) {
	const changed: Element[] = [];
	for (const element of Array.from(document.body.children)) {
		if (element === keep || element.hasAttribute("inert")) continue;
		if (element.tagName === "SCRIPT" || element.tagName === "STYLE") continue;
		element.setAttribute("inert", "");
		changed.push(element);
	}
	return () => {
		for (const element of changed) element.removeAttribute("inert");
	};
}

function isEditable(element: EventTarget | null) {
	return (
		element instanceof HTMLElement &&
		(element.isContentEditable ||
			["INPUT", "TEXTAREA", "SELECT"].includes(element.tagName))
	);
}

const contentVariants = {
	enter: ({ dir, reduced }: { dir: number; reduced: boolean }) => ({
		opacity: 0,
		x: reduced ? 0 : dir * CONTENT_SLIDE,
	}),
	center: { opacity: 1, x: 0 },
	exit: ({ dir, reduced }: { dir: number; reduced: boolean }) => ({
		opacity: 0,
		x: reduced ? 0 : dir * -CONTENT_SLIDE,
	}),
};

function CoachTour({
	steps,
	open: openProp,
	defaultOpen = false,
	onOpenChange,
	stepIndex: stepProp,
	defaultStepIndex = 0,
	onStepChange,
	onComplete,
	onDismiss,
	padding = 8,
	radius = 12,
	dismissOnOverlayClick = true,
	closeOnEscape = true,
	container,
	haptics = true,
	sound = false,
	labels: labelsProp,
	className,
	ref,
}: CoachTourProps) {
	const labels = { ...DEFAULT_LABELS, ...labelsProp };
	const count = steps.length;

	const [uncontrolledOpen, setUncontrolledOpen] = useState(defaultOpen);
	const open = (openProp ?? uncontrolledOpen) && count > 0;
	const [uncontrolledIndex, setUncontrolledIndex] = useState(defaultStepIndex);
	const index = clamp(stepProp ?? uncontrolledIndex, 0, Math.max(0, count - 1));
	const step = steps[index];

	// An uncontrolled index starts over each time the tour opens.
	const [prevOpen, setPrevOpen] = useState(open);
	if (prevOpen !== open) {
		setPrevOpen(open);
		if (open && stepProp === undefined) setUncontrolledIndex(defaultStepIndex);
	}

	// Direction of travel, for the content slide and for skipping missing targets.
	const [travel, setTravel] = useState({ index, dir: 1 });
	if (travel.index !== index) {
		setTravel({ index, dir: index > travel.index ? 1 : -1 });
	}
	const dir = travel.dir;

	const reduced = useReducedMotion() ?? false;
	const { trigger: haptic } = useWebHaptics();
	// Sound stays on under reduced motion; only movement is reduced.
	const { click: playClick } = useTiks({ respectReducedMotion: false });

	const ids = useId().replace(/[^\w-]/g, "");
	const titleId = `coach-tour-${ids}-title-${index}`;
	const bodyId = `coach-tour-${ids}-body-${index}`;

	const [portal, setPortal] = useState<HTMLElement | null>(null);
	const overlayRef = useRef<HTMLDivElement | null>(null);
	const cardRef = useRef<HTMLDivElement | null>(null);
	const holeRef = useRef<Box>({ x: 0, y: 0, w: 0, h: 0 });
	const [side, setSide] = useState<Side>("bottom");
	const [origin, setOrigin] = useState("50% 0%");

	const holeX = useMotionValue(0);
	const holeY = useMotionValue(0);
	const holeW = useMotionValue(0);
	const holeH = useMotionValue(0);
	const cardX = useMotionValue(0);
	const cardY = useMotionValue(0);

	const animsRef = useRef<AnimationPlaybackControls[]>([]);
	/** True while the spotlight is springing to a new target. */
	const glidingRef = useRef(false);
	const glideTokenRef = useRef(0);
	/** Whether the next measurement should spring rather than jump. */
	const glideNextRef = useRef(false);

	// Latest props for the imperative handlers below, so they never re-bind.
	const latest = useRef({
		steps,
		index,
		open,
		openProp,
		stepProp,
		onOpenChange,
		onStepChange,
		onComplete,
		onDismiss,
		padding,
		container,
		haptics,
		sound,
		reduced,
		closeOnEscape,
	});
	latest.current = {
		steps,
		index,
		open,
		openProp,
		stepProp,
		onOpenChange,
		onStepChange,
		onComplete,
		onDismiss,
		padding,
		container,
		haptics,
		sound,
		reduced,
		closeOnEscape,
	};

	useEffect(() => {
		setPortal(container ? container.current : document.body);
	}, [container]);

	const setOpen = useCallback((next: boolean) => {
		const { openProp, onOpenChange } = latest.current;
		if (openProp === undefined) setUncontrolledOpen(next);
		onOpenChange?.(next);
	}, []);

	const setIndex = useCallback((next: number) => {
		const { stepProp, onStepChange } = latest.current;
		if (stepProp === undefined) setUncontrolledIndex(next);
		onStepChange?.(next);
	}, []);

	/** Moves to a step on user input, with a light tick. */
	const goTo = useCallback(
		(next: number) => {
			const { steps, index, haptics, sound } = latest.current;
			if (next < 0 || next >= steps.length || next === index) return;
			glideNextRef.current = true;
			setIndex(next);
			if (haptics) void haptic("light");
			if (sound) playClick();
		},
		[haptic, playClick, setIndex],
	);

	const complete = useCallback(() => {
		latest.current.onComplete?.();
		setOpen(false);
	}, [setOpen]);

	const dismiss = useCallback(() => {
		latest.current.onDismiss?.(latest.current.index);
		setOpen(false);
	}, [setOpen]);

	const next = useCallback(() => {
		const { index, steps } = latest.current;
		if (index >= steps.length - 1) complete();
		else goTo(index + 1);
	}, [complete, goTo]);

	const back = useCallback(() => goTo(latest.current.index - 1), [goTo]);

	useImperativeHandle(
		ref,
		() => ({
			start: (stepIndex = 0) => {
				setIndex(stepIndex);
				setOpen(true);
			},
			close: () => setOpen(false),
		}),
		[setIndex, setOpen],
	);

	const stopGlide = useCallback(() => {
		for (const controls of animsRef.current) controls.stop();
		animsRef.current = [];
		glidingRef.current = false;
	}, []);

	/**
	 * Measures the current target and moves the spotlight and card to it.
	 * `glide` springs there; otherwise it follows a glide in flight, or jumps.
	 */
	const measure = useCallback(
		(glide: boolean) => {
			const { steps, index, padding, container, reduced } = latest.current;
			const card = cardRef.current;
			const scope = container?.current ?? document;
			const element = resolveTarget(steps[index]?.target, scope);
			if (!element || !card) return false;

			const frame = frameOf(container?.current ?? null);
			const rect = element.getBoundingClientRect();
			const hole: Box = {
				x: (rect.left - frame.left) / frame.scale - padding,
				y: (rect.top - frame.top) / frame.scale - padding,
				w: rect.width / frame.scale + padding * 2,
				h: rect.height / frame.scale + padding * 2,
			};
			holeRef.current = hole;
			const placed = placeCard(
				hole,
				{ w: card.offsetWidth, h: card.offsetHeight },
				frame,
				steps[index]?.placement ?? "auto",
			);
			setSide(placed.side);
			setOrigin(placed.origin);

			const targets: [MotionValue<number>, number][] = [
				[holeX, hole.x],
				[holeY, hole.y],
				[holeW, hole.w],
				[holeH, hole.h],
				[cardX, placed.x],
				[cardY, placed.y],
			];
			if (reduced || !(glide || glidingRef.current)) {
				stopGlide();
				for (const [value, to] of targets) value.jump(to);
				return true;
			}
			// Retargeting keeps each spring's velocity, so rapid steps queue one glide.
			const token = ++glideTokenRef.current;
			glidingRef.current = true;
			animsRef.current = targets.map(([value, to]) =>
				animate(value, to, GLIDE_SPRING),
			);
			void Promise.all(animsRef.current).then(() => {
				if (token === glideTokenRef.current) glidingRef.current = false;
			});
			return true;
		},
		[holeX, holeY, holeW, holeH, cardX, cardY, stopGlide],
	);

	const target = step?.target;
	const placement = step?.placement;

	// Resolve the step's target, skip it when missing, then move to it.
	// biome-ignore lint/correctness/useExhaustiveDependencies: placement and padding change where the card and hole land.
	useLayoutEffect(() => {
		if (!open || !portal) return;
		const { steps, container, reduced } = latest.current;
		const scope = container?.current ?? document;
		const element = resolveTarget(target, scope);
		if (!element) {
			if (isDev) {
				console.warn(
					`[CoachTour] Step ${index + 1} ("${steps[index]?.title}") has no target in the page; skipping it.`,
				);
			}
			// Keep going the way the user was heading, then try the other way.
			const order = [
				...Array.from(
					{ length: steps.length },
					(_, i) => index + dir * (i + 1),
				),
				...Array.from(
					{ length: steps.length },
					(_, i) => index - dir * (i + 1),
				),
			];
			const fallback = order.find(
				(i) =>
					i >= 0 && i < steps.length && resolveTarget(steps[i]?.target, scope),
			);
			if (fallback === undefined) setOpen(false);
			else setIndex(fallback);
			return;
		}
		if (!container) {
			const rect = element.getBoundingClientRect();
			if (rect.top < 0 || rect.bottom > window.innerHeight) {
				element.scrollIntoView({
					block: "center",
					inline: "nearest",
					behavior: reduced ? "auto" : "smooth",
				});
			}
		}
		const glide = glideNextRef.current;
		glideNextRef.current = false;
		measure(glide);
	}, [
		open,
		portal,
		index,
		dir,
		target,
		placement,
		padding,
		measure,
		setIndex,
		setOpen,
	]);

	// Follow the target through resizes and scrolls.
	// biome-ignore lint/correctness/useExhaustiveDependencies: a new step observes a new target.
	useEffect(() => {
		if (!open || !portal) return;
		let frame = 0;
		const schedule = () => {
			cancelAnimationFrame(frame);
			frame = requestAnimationFrame(() => measure(false));
		};
		window.addEventListener("resize", schedule);
		window.addEventListener("scroll", schedule, {
			capture: true,
			passive: true,
		});
		const observer = new ResizeObserver(schedule);
		const { container, steps, index } = latest.current;
		const element = resolveTarget(
			steps[index]?.target,
			container?.current ?? document,
		);
		if (element) observer.observe(element);
		if (cardRef.current) observer.observe(cardRef.current);
		if (container?.current) observer.observe(container.current);
		return () => {
			cancelAnimationFrame(frame);
			window.removeEventListener("resize", schedule);
			window.removeEventListener("scroll", schedule, { capture: true });
			observer.disconnect();
		};
	}, [open, portal, index, target, measure]);

	// Closing mid-glide freezes the hole where it is while the overlay fades.
	useEffect(() => {
		if (!open) stopGlide();
	}, [open, stopGlide]);

	// Move focus into the card on open and give it back on close. A tour that
	// is open on mount leaves focus alone, so it never steals the page's focus.
	const openOnMountRef = useRef(open);
	useEffect(() => {
		if (!open || !portal) return;
		if (openOnMountRef.current) {
			openOnMountRef.current = false;
			return;
		}
		const previous = document.activeElement as HTMLElement | null;
		cardRef.current?.focus({ preventScroll: true });
		return () => {
			const active = document.activeElement;
			if (
				previous?.isConnected &&
				(!active ||
					active === document.body ||
					cardRef.current?.contains(active))
			) {
				previous.focus({ preventScroll: true });
			}
		};
	}, [open, portal]);
	useEffect(() => {
		if (!open) openOnMountRef.current = false;
	}, [open]);

	// A page tour is modal: everything else is inert while it is open.
	useEffect(() => {
		if (!open || !portal || container) return;
		const overlay = overlayRef.current;
		if (!overlay) return;
		return inertOthers(overlay);
	}, [open, portal, container]);

	// Escape and the arrow keys. A contained tour only listens while focus is in it.
	useEffect(() => {
		if (!open) return;
		const onKeyDown = (event: globalThis.KeyboardEvent) => {
			if (event.defaultPrevented || event.metaKey || event.ctrlKey) return;
			const { container, closeOnEscape } = latest.current;
			const root = container?.current;
			const active = document.activeElement;
			if (
				root &&
				!root.contains(active) &&
				!overlayRef.current?.contains(active)
			) {
				return;
			}
			if (event.key === "Escape" && closeOnEscape) {
				event.preventDefault();
				dismiss();
			} else if (isEditable(event.target)) {
				return;
			} else if (event.key === "ArrowRight") {
				event.preventDefault();
				goTo(latest.current.index + 1);
			} else if (event.key === "ArrowLeft") {
				event.preventDefault();
				back();
			}
		};
		document.addEventListener("keydown", onKeyDown);
		return () => document.removeEventListener("keydown", onKeyDown);
	}, [open, dismiss, goTo, back]);

	// Keep Tab cycling inside the card.
	const onCardKeyDown = (event: KeyboardEvent<HTMLDivElement>) => {
		if (event.key !== "Tab") return;
		const card = cardRef.current;
		if (!card) return;
		const focusable = Array.from(
			card.querySelectorAll<HTMLElement>(FOCUSABLE),
		).filter((element) => !element.closest("[inert]"));
		if (focusable.length === 0) {
			event.preventDefault();
			return;
		}
		const first = focusable[0];
		const last = focusable[focusable.length - 1];
		const active = document.activeElement;
		if (event.shiftKey && (active === first || active === card)) {
			event.preventDefault();
			last?.focus();
		} else if (!event.shiftKey && active === last) {
			event.preventDefault();
			first?.focus();
		}
	};

	const onOverlayClick = (event: MouseEvent<HTMLDivElement>) => {
		if (!dismissOnOverlayClick) return;
		// A click on the spotlit element itself keeps the tour open.
		const element = overlayRef.current;
		if (element) {
			const overlay = element.getBoundingClientRect();
			const scale = scaleOf(element, overlay);
			const x = (event.clientX - overlay.left) / scale;
			const y = (event.clientY - overlay.top) / scale;
			const hole = holeRef.current;
			if (
				x >= hole.x &&
				x <= hole.x + hole.w &&
				y >= hole.y &&
				y <= hole.y + hole.h
			) {
				return;
			}
		}
		dismiss();
	};

	if (!portal) return null;

	const last = index === count - 1;
	const announcement = step
		? `Step ${index + 1} of ${count}: ${step.title}`
		: "";

	return createPortal(
		<AnimatePresence>
			{open && step ? (
				<motion.div
					key="coach-tour"
					ref={overlayRef}
					data-slot="coach-tour"
					initial={{ opacity: 0 }}
					animate={{ opacity: 1 }}
					exit={{ opacity: 0 }}
					transition={reduced ? { duration: 0 } : OVERLAY_FADE}
					className={cn(
						"inset-0 z-50 overflow-hidden [--coach-tour-scrim:rgb(9_9_11/0.55)] dark:[--coach-tour-scrim:rgb(0_0_0/0.7)]",
						container ? "absolute" : "fixed",
					)}
				>
					<div
						aria-hidden="true"
						data-slot="coach-tour-overlay"
						onClick={onOverlayClick}
						className={cn(
							"absolute inset-0",
							dismissOnOverlayClick && "cursor-pointer",
						)}
					/>
					<motion.div
						aria-hidden="true"
						data-slot="coach-tour-spotlight"
						className="pointer-events-none absolute top-0 left-0"
						style={{
							x: holeX,
							y: holeY,
							width: holeW,
							height: holeH,
							borderRadius: radius,
							boxShadow:
								"0 0 0 1.5px rgb(255 255 255 / 0.55), 0 0 0 200vmax var(--coach-tour-scrim)",
						}}
					/>

					<span
						role="status"
						aria-live="polite"
						aria-atomic
						className="sr-only"
					>
						{announcement}
					</span>

					<motion.div
						ref={cardRef}
						role="dialog"
						aria-modal="true"
						aria-labelledby={titleId}
						aria-describedby={step.body ? bodyId : undefined}
						tabIndex={-1}
						data-slot="coach-tour-card"
						data-side={side}
						onKeyDown={onCardKeyDown}
						initial={reduced ? { opacity: 0 } : { opacity: 0, scale: 0.94 }}
						animate={{ opacity: 1, scale: 1 }}
						transition={reduced ? { duration: 0 } : CARD_SPRING}
						style={{
							x: cardX,
							y: cardY,
							transformOrigin: origin,
						}}
						className={cn(
							"absolute top-0 left-0 flex w-[min(19rem,calc(100%-24px))] flex-col gap-3 rounded-2xl border border-border/80 bg-popover p-4 text-popover-foreground shadow-xl outline-none ring-1 ring-black/5 dark:ring-white/5",
							className,
						)}
					>
						<div className="flex items-center justify-between gap-3">
							<span
								data-slot="coach-tour-count"
								className="font-medium text-muted-foreground text-xs tabular-nums"
							>
								{index + 1} of {count}
							</span>
							<button
								type="button"
								onClick={dismiss}
								data-slot="coach-tour-skip"
								className="-my-1 -mr-1.5 cursor-pointer rounded-md px-1.5 py-1 font-medium text-muted-foreground text-xs outline-none transition-colors duration-150 [-webkit-tap-highlight-color:transparent] hover:text-foreground focus-visible:ring-2 focus-visible:ring-ring/60"
							>
								{labels.skip}
							</button>
						</div>

						<div className="relative">
							<AnimatePresence
								mode="popLayout"
								initial={false}
								custom={{ dir, reduced }}
							>
								<motion.div
									key={index}
									custom={{ dir, reduced }}
									variants={contentVariants}
									initial="enter"
									animate="center"
									exit="exit"
									transition={reduced ? { duration: 0.12 } : CONTENT_FADE}
									className="flex flex-col gap-1"
								>
									<h2
										id={titleId}
										className="font-semibold text-[15px] text-foreground leading-snug tracking-[-0.01em]"
									>
										{step.title}
									</h2>
									{step.body ? (
										<div
											id={bodyId}
											className="text-muted-foreground text-sm leading-normal"
										>
											{step.body}
										</div>
									) : null}
								</motion.div>
							</AnimatePresence>
						</div>

						<div className="flex items-center justify-between gap-3 pt-1">
							<div
								aria-hidden="true"
								data-slot="coach-tour-dots"
								className="flex items-center gap-1"
							>
								{steps.map((item, i) => (
									<span
										key={`${i}-${item.title}`}
										className={cn(
											"h-1.5 rounded-full transition-[width,background-color] duration-250 ease-[cubic-bezier(0.23,1,0.32,1)]",
											i === index
												? "w-4 bg-foreground"
												: "w-1.5 bg-foreground/20",
										)}
									/>
								))}
							</div>
							<div className="flex items-center gap-1.5">
								<button
									type="button"
									onClick={back}
									disabled={index === 0}
									data-slot="coach-tour-back"
									className="inline-flex h-8 cursor-pointer items-center rounded-lg px-3 font-medium text-muted-foreground text-sm outline-none transition-[background-color,color,opacity,transform] duration-150 ease-out [-webkit-tap-highlight-color:transparent] hover:bg-muted hover:text-foreground focus-visible:ring-2 focus-visible:ring-ring/60 active:scale-[0.97] disabled:pointer-events-none disabled:opacity-40"
								>
									{labels.back}
								</button>
								<button
									type="button"
									onClick={next}
									data-slot="coach-tour-next"
									className="inline-flex h-8 cursor-pointer items-center rounded-lg bg-primary px-3 font-medium text-primary-foreground text-sm outline-none transition-[background-color,transform] duration-150 ease-out [-webkit-tap-highlight-color:transparent] hover:bg-primary/90 focus-visible:ring-2 focus-visible:ring-ring/60 focus-visible:ring-offset-2 focus-visible:ring-offset-popover active:scale-[0.97]"
								>
									{last ? labels.done : labels.next}
								</button>
							</div>
						</div>
					</motion.div>
				</motion.div>
			) : null}
		</AnimatePresence>,
		portal,
	);
}

export { CoachTour };
