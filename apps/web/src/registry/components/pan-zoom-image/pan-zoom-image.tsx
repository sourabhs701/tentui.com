"use client";

import { Minus, Plus, RotateCcw } from "lucide-react";
import {
	type AnimationPlaybackControls,
	animate,
	motion,
	useMotionTemplate,
	useMotionValue,
	useReducedMotion,
	useTransform,
} from "motion/react";
import {
	type ComponentProps,
	type KeyboardEvent,
	type PointerEvent,
	type SyntheticEvent,
	useCallback,
	useEffect,
	useId,
	useLayoutEffect,
	useRef,
	useState,
} from "react";
import { useWebHaptics } from "web-haptics/react";

import { cn } from "@/lib/utils";

/** Release, double-tap and reset: a soft spring with a hint of settle. */
const settleSpring = { type: "spring", stiffness: 260, damping: 28 } as const;

/** Buttons and keys: quick and critically damped, so repeated presses stay crisp. */
const stepSpring = { type: "spring", visualDuration: 0.24, bounce: 0 } as const;

/** Pointer travel in px before a press stops counting as a tap. */
const TAP_SLOP = 6;
/** Max gap in ms between two taps that toggle zoom. */
const DOUBLE_TAP_MS = 300;
/** Max distance in px between two taps that toggle zoom. */
const DOUBLE_TAP_DISTANCE = 32;
/** How far past an edge a pan can stretch, as a fraction of the viewport. */
const PAN_OVERSCROLL = 0.18;
/** How far past min or max a pinch can stretch, as a fraction of that limit. */
const ZOOM_OVERSCROLL = 0.22;
/** How far a released fling carries, in ms of release velocity. */
const FLING_PROJECTION_MS = 160;
/** Keyboard pan per arrow press, as a fraction of the viewport (Shift: large). */
const KEY_PAN = 0.15;
const KEY_PAN_LARGE = 0.45;

const EPSILON = 0.001;

type Point = { x: number; y: number };

export type PanZoomImageFit = "contain" | "cover";

export interface PanZoomImageClassNames {
	/** The pointer surface that clips the image. */
	stage?: string;
	/** The `<img>`, inside the transformed frame. */
	image?: string;
	/** Shimmer shown until the image has loaded. */
	placeholder?: string;
	/** The floating zoom toolbar. */
	controls?: string;
}

export interface PanZoomImageProps
	extends Omit<ComponentProps<"div">, "children" | "defaultValue"> {
	/** Image URL. */
	src: string;
	/** Describes the image for screen readers. Required, because the image is the content. */
	alt: string;
	/** Intrinsic width; with `height`, frames the image before it loads. */
	width?: number;
	/** Intrinsic height; with `width`, frames the image before it loads. */
	height?: number;
	/** How the image sits in the viewport at zoom 1. Defaults to `"contain"`. */
	fit?: PanZoomImageFit;
	/** Controlled zoom, where 1 is the fitted image. Changes spring around the viewport center. */
	zoom?: number;
	/** Initial zoom when uncontrolled. Defaults to 1 (fit). */
	defaultZoom?: number;
	/** Image point (0 to 1 on each axis) centered in the viewport on first load. Defaults to the middle. */
	defaultCenter?: Point;
	/** Called with the zoom a gesture, wheel step, key press or button lands on. */
	onZoomChange?: (zoom: number) => void;
	/** Lowest zoom. Pinching below it stretches and springs back. Defaults to 1. */
	minZoom?: number;
	/** Highest zoom. Defaults to 4. */
	maxZoom?: number;
	/** Zoom a double-click or double-tap jumps to. Defaults to 2.5. */
	doubleTapZoom?: number;
	/** Zoom change per button or `+` / `-` press. Defaults to 0.5. */
	zoomStep?: number;
	/** Shows the zoom toolbar. Defaults to `true`. */
	controls?: boolean;
	/** Light haptic when the image snaps back to fit, on supported devices. Defaults to `false`. */
	haptics?: boolean;
	/** Accessible name of the viewport. Defaults to `"Zoomable image"`. */
	label?: string;
	/** Extra attributes for the `<img>`, such as `srcSet`, `sizes` or `crossOrigin`. */
	imageProps?: Omit<
		ComponentProps<"img">,
		"src" | "alt" | "width" | "height" | "style" | "className"
	>;
	/** Class overrides for inner slots. */
	classNames?: PanZoomImageClassNames;
}

type Gesture =
	| {
			kind: "pan";
			pointerId: number;
			start: Point;
			origin: Point;
			samples: { t: number; x: number; y: number }[];
	  }
	| {
			kind: "pinch";
			startDistance: number;
			startMid: Point;
			startScale: number;
			origin: Point;
			lastMid: Point;
	  };

function clamp(value: number, min: number, max: number) {
	return Math.min(Math.max(value, min), max);
}

/** Square-root resistance: 1:1 at first, then easing toward `max`. */
function resist(over: number, max: number) {
	if (over <= 0 || max <= 0) return 0;
	return max * (1 - Math.exp(1 - Math.sqrt(1 + (2 * over) / max)));
}

/** Keeps `value` inside `[min, max]`, letting it stretch past either end by up to `max`. */
function rubber(value: number, min: number, max: number, stretch: number) {
	if (value < min) return min - resist(min - value, stretch);
	if (value > max) return max + resist(value - max, stretch);
	return value;
}

/** Translation that keeps viewport point `p` over the same image point while scale goes `s0` to `s1`. */
function zoomAbout(t0: number, s0: number, s1: number, p: number) {
	return p - (s1 / s0) * (p - t0);
}

function roundZoom(value: number) {
	return Math.round(value * 1000) / 1000;
}

/**
 * Inline image viewport that zooms with pinch, Ctrl/⌘ + wheel, double-tap,
 * buttons and keys, pans with drag, and springs back inside its edges.
 */
export function PanZoomImage({
	src,
	alt,
	width,
	height,
	fit = "contain",
	zoom,
	defaultZoom = 1,
	defaultCenter,
	onZoomChange,
	minZoom = 1,
	maxZoom = 4,
	doubleTapZoom = 2.5,
	zoomStep = 0.5,
	controls = true,
	haptics = false,
	label = "Zoomable image",
	imageProps,
	classNames,
	className,
	onKeyDown,
	...props
}: PanZoomImageProps) {
	const reduceMotion = useReducedMotion() ?? false;
	const { trigger: haptic } = useWebHaptics();
	const instructionsId = useId();

	const min = Math.max(0.05, Math.min(minZoom, maxZoom));
	const max = Math.max(minZoom, maxZoom);
	const fitZoom = clamp(1, min, max);
	const initialZoom = clamp(zoom ?? defaultZoom, min, max);

	const scale = useMotionValue(initialZoom);
	const x = useMotionValue(0);
	const y = useMotionValue(0);
	const transform = useMotionTemplate`translate(-50%, -50%) translate3d(${x}px, ${y}px, 0) scale(${scale})`;
	const percent = useTransform(scale, (s) => `${Math.round(s * 100)}%`);

	const [viewport, setViewport] = useState({ width: 0, height: 0 });
	const [natural, setNatural] = useState(() =>
		width && height ? { width, height } : null,
	);
	const [status, setStatus] = useState<"loading" | "loaded" | "error">(
		"loading",
	);
	const [level, setLevel] = useState(initialZoom);
	const [atFit, setAtFit] = useState(Math.abs(initialZoom - fitZoom) < EPSILON);
	const [pannable, setPannable] = useState(false);
	const [dragging, setDragging] = useState(false);
	const [announcement, setAnnouncement] = useState("");

	const stageRef = useRef<HTMLDivElement>(null);
	const frameRef = useRef<HTMLDivElement>(null);
	const imageRef = useRef<HTMLImageElement>(null);
	const animationRef = useRef<AnimationPlaybackControls | null>(null);
	const pointersRef = useRef(new Map<number, Point>());
	const gestureRef = useRef<Gesture | null>(null);
	const tapRef = useRef<{ start: Point; time: number; moved: boolean } | null>(
		null,
	);
	const lastTapRef = useRef<{ point: Point; time: number } | null>(null);
	const lastEmittedRef = useRef(initialZoom);
	const placedRef = useRef(false);

	// Fitted image size at zoom 1, before any transform.
	let content = { width: viewport.width, height: viewport.height };
	if (natural && viewport.width > 0 && viewport.height > 0) {
		const ratio = (fit === "cover" ? Math.max : Math.min)(
			viewport.width / natural.width,
			viewport.height / natural.height,
		);
		content = { width: natural.width * ratio, height: natural.height * ratio };
	}
	const measured = viewport.width > 0 && natural !== null;

	// Handlers read the latest layout and props without being re-created.
	const live = useRef({
		viewport,
		content,
		min,
		max,
		fitZoom,
		reduceMotion,
		haptics,
		onZoomChange,
	});
	live.current = {
		viewport,
		content,
		min,
		max,
		fitZoom,
		reduceMotion,
		haptics,
		onZoomChange,
	};

	/** Furthest the image can travel from center on each axis at scale `s`. */
	const boundsAt = useCallback((s: number) => {
		const { viewport: v, content: c } = live.current;
		return {
			x: Math.max(0, (c.width * s - v.width) / 2),
			y: Math.max(0, (c.height * s - v.height) / 2),
		};
	}, []);

	const clampPan = useCallback(
		(t: Point, s: number): Point => {
			const b = boundsAt(s);
			return { x: clamp(t.x, -b.x, b.x), y: clamp(t.y, -b.y, b.y) };
		},
		[boundsAt],
	);

	const setMoving = useCallback((moving: boolean) => {
		// Only hint the compositor while moving, so the image re-rasterizes sharp once it rests.
		if (frameRef.current) {
			frameRef.current.style.willChange = moving ? "transform" : "";
		}
	}, []);

	const stop = useCallback(() => {
		animationRef.current?.stop();
		animationRef.current = null;
		// A cancelled spring never completes, so drop the compositor hint here too.
		setMoving(false);
	}, [setMoving]);

	/** Records where the view lands: buttons state, `onZoomChange`, and the optional announcement. */
	const commit = useCallback(
		(s: number, t: Point, announce = false) => {
			const rounded = roundZoom(s);
			const { fitZoom: f, onZoomChange: emit } = live.current;
			const b = boundsAt(s);
			setLevel(rounded);
			setAtFit(
				Math.abs(rounded - f) < EPSILON &&
					Math.abs(t.x) < 0.5 &&
					Math.abs(t.y) < 0.5,
			);
			setPannable(b.x > 0.5 || b.y > 0.5);
			if (announce) {
				const text = `Zoom ${Math.round(rounded * 100)}%`;
				// A trailing no-break space makes a repeat a new string, so it is read again.
				setAnnouncement((prev) => (prev === text ? `${text}\u00a0` : text));
			}
			if (Math.abs(rounded - lastEmittedRef.current) >= EPSILON) {
				lastEmittedRef.current = rounded;
				emit?.(rounded);
			}
		},
		[boundsAt],
	);

	/** Moves to a scale and translation on one spring, so a zoom focal point stays put. */
	const moveTo = useCallback(
		(
			s1: number,
			t1: Point,
			transition: typeof settleSpring | typeof stepSpring,
		) => {
			stop();
			const s0 = scale.get();
			const x0 = x.get();
			const y0 = y.get();
			if (
				live.current.reduceMotion ||
				(Math.abs(s1 - s0) < EPSILON &&
					Math.abs(t1.x - x0) < 0.5 &&
					Math.abs(t1.y - y0) < 0.5)
			) {
				scale.set(s1);
				x.set(t1.x);
				y.set(t1.y);
				setMoving(false);
				return;
			}
			setMoving(true);
			animationRef.current = animate(0, 1, {
				...transition,
				onUpdate: (k) => {
					scale.set(s0 + (s1 - s0) * k);
					x.set(x0 + (t1.x - x0) * k);
					y.set(y0 + (t1.y - y0) * k);
				},
				onComplete: () => {
					animationRef.current = null;
					setMoving(false);
				},
			});
		},
		[scale, setMoving, stop, x, y],
	);

	/** Zooms to `target` (clamped) around viewport point `focal`, relative to the viewport center. */
	const zoomTo = useCallback(
		(
			target: number,
			focal: Point,
			transition: typeof settleSpring | typeof stepSpring,
			announce = false,
		) => {
			const { min: lo, max: hi } = live.current;
			const s0 = scale.get();
			const s1 = clamp(target, lo, hi);
			const t1 = clampPan(
				{
					x: zoomAbout(x.get(), s0, s1, focal.x),
					y: zoomAbout(y.get(), s0, s1, focal.y),
				},
				s1,
			);
			moveTo(s1, t1, transition);
			commit(s1, t1, announce);
			return s1;
		},
		[clampPan, commit, moveTo, scale, x, y],
	);

	const reset = useCallback(
		(announce = false) => {
			const f = live.current.fitZoom;
			moveTo(f, { x: 0, y: 0 }, settleSpring);
			commit(f, { x: 0, y: 0 }, announce);
		},
		[commit, moveTo],
	);

	/** Converts client coordinates to a point relative to the viewport center. */
	const toViewport = useCallback((clientX: number, clientY: number): Point => {
		const rect = stageRef.current?.getBoundingClientRect();
		if (!rect) return { x: 0, y: 0 };
		return {
			x: clientX - rect.left - rect.width / 2,
			y: clientY - rect.top - rect.height / 2,
		};
	}, []);

	// Track the viewport size; keep the current view inside the new edges.
	useLayoutEffect(() => {
		const stage = stageRef.current;
		if (!stage) return;
		const observer = new ResizeObserver(([entry]) => {
			if (!entry) return;
			const { width: w, height: h } = entry.contentRect;
			setViewport((prev) =>
				prev.width === w && prev.height === h ? prev : { width: w, height: h },
			);
		});
		observer.observe(stage);
		return () => observer.disconnect();
	}, []);

	// A cached image can finish loading before hydration attaches `onLoad`.
	useEffect(() => {
		const image = imageRef.current;
		if (image?.complete && image.naturalWidth > 0) {
			setNatural({ width: image.naturalWidth, height: image.naturalHeight });
			setStatus("loaded");
		}
	}, []);

	// A new source starts over at the initial view.
	const previousSrc = useRef(src);
	useLayoutEffect(() => {
		if (previousSrc.current === src) return;
		previousSrc.current = src;
		stop();
		placedRef.current = false;
		scale.set(initialZoom);
		x.set(0);
		y.set(0);
		setStatus("loading");
		setNatural(width && height ? { width, height } : null);
	}, [height, initialZoom, scale, src, stop, width, x, y]);

	// Place the first view once the layout is known, then re-clamp on every resize.
	// biome-ignore lint/correctness/useExhaustiveDependencies: re-runs on a new source or layout; `defaultCenter` and `zoom` are read once at placement
	useLayoutEffect(() => {
		if (!measured) return;
		if (!placedRef.current) {
			placedRef.current = true;
			// A controlled zoom that changed while the image loaded wins over the first render's.
			const s = zoom === undefined ? scale.get() : clamp(zoom, min, max);
			scale.set(s);
			lastEmittedRef.current = roundZoom(s);
			const c = defaultCenter ?? { x: 0.5, y: 0.5 };
			const t = clampPan(
				{
					x: -(c.x - 0.5) * content.width * s,
					y: -(c.y - 0.5) * content.height * s,
				},
				s,
			);
			x.set(t.x);
			y.set(t.y);
			commit(s, t);
			return;
		}
		if (animationRef.current || gestureRef.current) return;
		const s = scale.get();
		const t = clampPan({ x: x.get(), y: y.get() }, s);
		x.set(t.x);
		y.set(t.y);
		commit(s, t);
	}, [
		src,
		measured,
		content.width,
		content.height,
		viewport.width,
		viewport.height,
	]);

	// Controlled zoom springs around the viewport center.
	useEffect(() => {
		if (zoom === undefined || !placedRef.current) return;
		if (Math.abs(zoom - lastEmittedRef.current) < EPSILON) return;
		lastEmittedRef.current = roundZoom(clamp(zoom, min, max));
		zoomTo(zoom, { x: 0, y: 0 }, settleSpring);
	}, [max, min, zoom, zoomTo]);

	// Tightened limits pull the current view back inside them.
	useEffect(() => {
		if (!placedRef.current || gestureRef.current) return;
		const s = scale.get();
		if (s < min - EPSILON || s > max + EPSILON) {
			zoomTo(s, { x: 0, y: 0 }, settleSpring);
		}
	}, [max, min, scale, zoomTo]);

	// Wheel and Safari trackpad gestures need non-passive native listeners.
	useEffect(() => {
		const stage = stageRef.current;
		if (!stage) return;

		const onWheel = (event: WheelEvent) => {
			if (!placedRef.current) return;
			const unit = event.deltaMode === 1 ? 16 : event.deltaMode === 2 ? 400 : 1;
			const s0 = scale.get();
			const { min: lo, max: hi } = live.current;

			if (event.ctrlKey || event.metaKey) {
				// Trackpad pinch arrives as Ctrl + wheel; a mouse notch is capped so one click is one step.
				event.preventDefault();
				stop();
				const delta = clamp(event.deltaY * unit, -50, 50);
				const s1 = clamp(s0 * Math.exp(-delta * 0.008), lo, hi);
				const p = toViewport(event.clientX, event.clientY);
				const t = clampPan(
					{
						x: zoomAbout(x.get(), s0, s1, p.x),
						y: zoomAbout(y.get(), s0, s1, p.y),
					},
					s1,
				);
				scale.set(s1);
				x.set(t.x);
				y.set(t.y);
				commit(s1, t);
				return;
			}

			// Plain scroll pans a zoomed image, and hands off to the page at the edges.
			const b = boundsAt(s0);
			if (b.x < 0.5 && b.y < 0.5) return;
			const t = clampPan(
				{
					x: x.get() - event.deltaX * unit,
					y: y.get() - event.deltaY * unit,
				},
				s0,
			);
			if (Math.abs(t.x - x.get()) < 0.1 && Math.abs(t.y - y.get()) < 0.1) {
				return;
			}
			event.preventDefault();
			stop();
			x.set(t.x);
			y.set(t.y);
			commit(s0, t);
		};

		// Safari on macOS reports trackpad pinch as gesture events, not Ctrl + wheel.
		let gestureStart = 1;
		const onGestureStart = (event: Event) => {
			if (pointersRef.current.size > 0) return;
			event.preventDefault();
			stop();
			gestureStart = scale.get();
		};
		const onGestureChange = (event: Event) => {
			if (pointersRef.current.size > 0 || !placedRef.current) return;
			event.preventDefault();
			const gesture = event as Event & {
				scale: number;
				clientX: number;
				clientY: number;
			};
			const { min: lo, max: hi } = live.current;
			const s0 = scale.get();
			const s1 = clamp(gestureStart * gesture.scale, lo, hi);
			const p = toViewport(gesture.clientX, gesture.clientY);
			const t = clampPan(
				{
					x: zoomAbout(x.get(), s0, s1, p.x),
					y: zoomAbout(y.get(), s0, s1, p.y),
				},
				s1,
			);
			scale.set(s1);
			x.set(t.x);
			y.set(t.y);
			commit(s1, t);
		};

		stage.addEventListener("wheel", onWheel, { passive: false });
		stage.addEventListener("gesturestart", onGestureStart);
		stage.addEventListener("gesturechange", onGestureChange);
		return () => {
			stage.removeEventListener("wheel", onWheel);
			stage.removeEventListener("gesturestart", onGestureStart);
			stage.removeEventListener("gesturechange", onGestureChange);
		};
	}, [boundsAt, clampPan, commit, scale, stop, toViewport, x, y]);

	useEffect(() => stop, [stop]);

	/** Starts a pan from one pointer or a pinch from two, picking up from the live transform. */
	const beginGesture = () => {
		const pointers = [...pointersRef.current.entries()];
		const origin = { x: x.get(), y: y.get() };
		if (pointers.length >= 2) {
			const [[, a], [, b]] = pointers as [[number, Point], [number, Point]];
			const mid = toViewport((a.x + b.x) / 2, (a.y + b.y) / 2);
			gestureRef.current = {
				kind: "pinch",
				startDistance: Math.max(1, Math.hypot(b.x - a.x, b.y - a.y)),
				startMid: mid,
				startScale: scale.get(),
				origin,
				lastMid: mid,
			};
		} else if (pointers.length === 1) {
			const [[id, p]] = pointers as [[number, Point]];
			gestureRef.current = {
				kind: "pan",
				pointerId: id,
				start: p,
				origin,
				samples: [{ t: performance.now(), x: origin.x, y: origin.y }],
			};
		} else {
			gestureRef.current = null;
		}
	};

	const handlePointerDown = (event: PointerEvent<HTMLDivElement>) => {
		if (status !== "loaded" || !placedRef.current) return;
		if (event.pointerType === "mouse" && event.button !== 0) return;
		stop();
		setMoving(true);
		try {
			event.currentTarget.setPointerCapture(event.pointerId);
		} catch {
			// The pointer can already be gone (lifted, or synthetic); track it uncaptured.
		}
		pointersRef.current.set(event.pointerId, {
			x: event.clientX,
			y: event.clientY,
		});
		tapRef.current =
			pointersRef.current.size === 1
				? {
						start: { x: event.clientX, y: event.clientY },
						time: performance.now(),
						moved: false,
					}
				: null;
		beginGesture();
		if (gestureRef.current?.kind === "pinch" || pannable) setDragging(true);
	};

	const handlePointerMove = (event: PointerEvent<HTMLDivElement>) => {
		if (!pointersRef.current.has(event.pointerId)) return;
		pointersRef.current.set(event.pointerId, {
			x: event.clientX,
			y: event.clientY,
		});
		const tap = tapRef.current;
		if (
			tap &&
			Math.hypot(event.clientX - tap.start.x, event.clientY - tap.start.y) >
				TAP_SLOP
		) {
			tap.moved = true;
		}

		const gesture = gestureRef.current;
		if (!gesture) return;
		const { viewport: v, min: lo, max: hi, reduceMotion: rm } = live.current;

		if (gesture.kind === "pinch") {
			const [a, b] = [...pointersRef.current.values()] as [Point, Point];
			const mid = toViewport((a.x + b.x) / 2, (a.y + b.y) / 2);
			const raw =
				gesture.startScale *
				(Math.hypot(b.x - a.x, b.y - a.y) / gesture.startDistance);
			const s = rm
				? clamp(raw, lo, hi)
				: rubber(raw, lo, hi, (raw < lo ? lo : hi) * ZOOM_OVERSCROLL);
			// The image point under the starting midpoint follows the fingers.
			const ratio = s / gesture.startScale;
			const t = {
				x: mid.x - ratio * (gesture.startMid.x - gesture.origin.x),
				y: mid.y - ratio * (gesture.startMid.y - gesture.origin.y),
			};
			const bound = boundsAt(s);
			scale.set(s);
			x.set(
				rm
					? clamp(t.x, -bound.x, bound.x)
					: rubber(t.x, -bound.x, bound.x, v.width * PAN_OVERSCROLL),
			);
			y.set(
				rm
					? clamp(t.y, -bound.y, bound.y)
					: rubber(t.y, -bound.y, bound.y, v.height * PAN_OVERSCROLL),
			);
			gesture.lastMid = mid;
			return;
		}

		if (event.pointerId !== gesture.pointerId) return;
		const s = scale.get();
		const bound = boundsAt(s);
		if (bound.x < 0.5 && bound.y < 0.5) return;
		const t = {
			x: gesture.origin.x + event.clientX - gesture.start.x,
			y: gesture.origin.y + event.clientY - gesture.start.y,
		};
		const nx = rm
			? clamp(t.x, -bound.x, bound.x)
			: rubber(t.x, -bound.x, bound.x, v.width * PAN_OVERSCROLL);
		const ny = rm
			? clamp(t.y, -bound.y, bound.y)
			: rubber(t.y, -bound.y, bound.y, v.height * PAN_OVERSCROLL);
		x.set(nx);
		y.set(ny);
		const now = performance.now();
		gesture.samples.push({ t: now, x: nx, y: ny });
		while (gesture.samples.length > 2 && now - gesture.samples[0].t > 80) {
			gesture.samples.shift();
		}
	};

	/** Springs back inside min/max and the edges, carrying a pan fling. */
	const settle = (gesture: Gesture | null) => {
		const { min: lo, max: hi, fitZoom: f } = live.current;
		const s = scale.get();
		const s1 = clamp(s, lo, hi);
		let t: Point = { x: x.get(), y: y.get() };

		if (gesture?.kind === "pinch" && Math.abs(s1 - s) > EPSILON) {
			t = {
				x: zoomAbout(t.x, s, s1, gesture.lastMid.x),
				y: zoomAbout(t.y, s, s1, gesture.lastMid.y),
			};
		}
		if (gesture?.kind === "pan") {
			const first = gesture.samples[0];
			const last = gesture.samples[gesture.samples.length - 1];
			const dt = last && first ? last.t - first.t : 0;
			// A pointer that paused before release carries nothing.
			if (first && last && dt > 0 && performance.now() - last.t < 50) {
				t = {
					x: t.x + ((last.x - first.x) / dt) * FLING_PROJECTION_MS,
					y: t.y + ((last.y - first.y) / dt) * FLING_PROJECTION_MS,
				};
			}
		}

		const t1 = clampPan(t, s1);
		moveTo(s1, t1, settleSpring);
		if (
			live.current.haptics &&
			s < s1 - EPSILON &&
			Math.abs(s1 - f) < EPSILON
		) {
			void haptic("light");
		}
		commit(s1, t1);
	};

	const handleDoubleTap = (clientX: number, clientY: number) => {
		const s = scale.get();
		const f = live.current.fitZoom;
		// Zoomed in: go back to fit. At fit scale (even panned, with `cover`): zoom in.
		if (s > f + 0.01) {
			reset();
			if (live.current.haptics) void haptic("light");
			return;
		}
		zoomTo(
			Math.max(doubleTapZoom, f),
			toViewport(clientX, clientY),
			settleSpring,
		);
	};

	const endPointer = (
		event: PointerEvent<HTMLDivElement>,
		cancelled: boolean,
	) => {
		if (!pointersRef.current.has(event.pointerId)) return;
		pointersRef.current.delete(event.pointerId);
		if (event.currentTarget.hasPointerCapture(event.pointerId)) {
			event.currentTarget.releasePointerCapture(event.pointerId);
		}

		// One finger lifted mid-pinch: carry on panning with the other.
		if (pointersRef.current.size > 0) {
			tapRef.current = null;
			beginGesture();
			return;
		}

		const gesture = gestureRef.current;
		gestureRef.current = null;
		setDragging(false);

		const tap = tapRef.current;
		tapRef.current = null;
		if (
			!cancelled &&
			tap &&
			!tap.moved &&
			performance.now() - tap.time < DOUBLE_TAP_MS
		) {
			const previous = lastTapRef.current;
			const now = performance.now();
			if (
				previous &&
				now - previous.time < DOUBLE_TAP_MS &&
				Math.hypot(
					event.clientX - previous.point.x,
					event.clientY - previous.point.y,
				) < DOUBLE_TAP_DISTANCE
			) {
				lastTapRef.current = null;
				handleDoubleTap(event.clientX, event.clientY);
				return;
			}
			lastTapRef.current = {
				point: { x: event.clientX, y: event.clientY },
				time: now,
			};
		}

		settle(gesture);
	};

	const step = (direction: 1 | -1) => {
		const current = level;
		const stepSize = zoomStep > 0 ? zoomStep : 0.5;
		// Land on the step grid (1, 1.5, 2…) so levels read as round percentages.
		const grid =
			direction > 0
				? Math.floor(current / stepSize + EPSILON) * stepSize + stepSize
				: Math.ceil(current / stepSize - EPSILON) * stepSize - stepSize;
		zoomTo(grid, { x: 0, y: 0 }, stepSpring, true);
	};

	const handleKeyDown = (event: KeyboardEvent<HTMLDivElement>) => {
		onKeyDown?.(event);
		if (
			event.defaultPrevented ||
			event.ctrlKey ||
			event.metaKey ||
			event.altKey
		) {
			return;
		}
		if (status !== "loaded") return;

		const { viewport: v } = live.current;
		const amount = event.shiftKey ? KEY_PAN_LARGE : KEY_PAN;
		let pan: Point | null = null;

		switch (event.key) {
			case "+":
			case "=":
				step(1);
				break;
			case "-":
			case "_":
				step(-1);
				break;
			case "0":
				reset(true);
				break;
			case "ArrowLeft":
				pan = { x: v.width * amount, y: 0 };
				break;
			case "ArrowRight":
				pan = { x: -v.width * amount, y: 0 };
				break;
			case "ArrowUp":
				pan = { x: 0, y: v.height * amount };
				break;
			case "ArrowDown":
				pan = { x: 0, y: -v.height * amount };
				break;
			default:
				return;
		}

		if (pan) {
			const s = scale.get();
			const bound = boundsAt(s);
			// Arrow keys only pan a zoomed image; otherwise they scroll the page.
			if (bound.x < 0.5 && bound.y < 0.5) return;
			const t = clampPan({ x: x.get() + pan.x, y: y.get() + pan.y }, s);
			moveTo(s, t, stepSpring);
			commit(s, t);
		}
		event.preventDefault();
	};

	const handleLoad = (event: SyntheticEvent<HTMLImageElement>) => {
		const image = event.currentTarget;
		setNatural({ width: image.naturalWidth, height: image.naturalHeight });
		setStatus("loaded");
		imageProps?.onLoad?.(event);
	};

	const handleError = (event: SyntheticEvent<HTMLImageElement>) => {
		setStatus("error");
		imageProps?.onError?.(event);
	};

	const ready = status === "loaded" && measured;
	const canZoomIn = ready && level < max - EPSILON;
	const canZoomOut = ready && level > min + EPSILON;

	return (
		<div
			role="group"
			aria-label={label}
			aria-describedby={instructionsId}
			// biome-ignore lint/a11y/noNoninteractiveTabindex: the viewport takes focus for its zoom and pan keys
			tabIndex={0}
			data-slot="pan-zoom-image"
			data-state={status}
			data-zoomed={atFit ? undefined : "true"}
			onKeyDown={handleKeyDown}
			className={cn(
				"group/pan-zoom relative isolate aspect-4/3 w-full select-none overflow-hidden rounded-2xl bg-muted/40 outline-none",
				"after:pointer-events-none after:absolute after:inset-0 after:z-10 after:rounded-[inherit] after:ring-1 after:ring-foreground/10 after:ring-inset",
				"focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2 focus-visible:ring-offset-background",
				className,
			)}
			{...props}
		>
			<div
				ref={stageRef}
				data-slot="stage"
				onPointerDown={handlePointerDown}
				onPointerMove={handlePointerMove}
				onPointerUp={(event) => endPointer(event, false)}
				onPointerCancel={(event) => endPointer(event, true)}
				className={cn(
					"absolute inset-0 overflow-hidden",
					// Page scroll keeps working until there is something to pan.
					pannable ? "touch-none" : "touch-pan-x touch-pan-y",
					ready &&
						(pannable
							? dragging
								? "cursor-grabbing"
								: "cursor-grab"
							: "cursor-zoom-in"),
					classNames?.stage,
				)}
			>
				<div
					aria-hidden="true"
					data-slot="placeholder"
					className={cn(
						"absolute inset-0 bg-muted transition-opacity duration-300 ease-out",
						status === "loading" && "animate-pulse motion-reduce:animate-none",
						status === "loaded" && "opacity-0",
						classNames?.placeholder,
					)}
				/>
				{status === "error" ? (
					<p className="absolute inset-0 flex items-center justify-center px-6 text-center text-muted-foreground text-sm">
						Image failed to load
					</p>
				) : null}
				<motion.div
					ref={frameRef}
					data-slot="frame"
					style={{
						transform,
						width: measured ? content.width : "100%",
						height: measured ? content.height : "100%",
					}}
					className="pointer-events-none absolute top-1/2 left-1/2 origin-center"
				>
					{/* biome-ignore lint/performance/noImgElement: framework-agnostic registry component */}
					<img
						{...imageProps}
						ref={imageRef}
						src={src}
						alt={alt}
						width={width}
						height={height}
						draggable={false}
						onLoad={handleLoad}
						onError={handleError}
						data-slot="image"
						style={{ objectFit: fit }}
						className={cn(
							"size-full max-w-none select-none transition-opacity duration-300 ease-out [-webkit-user-drag:none]",
							ready ? "opacity-100" : "opacity-0",
							classNames?.image,
						)}
					/>
				</motion.div>
			</div>

			{controls ? (
				<div
					data-slot="controls"
					className={cn(
						"absolute right-3 bottom-3 z-20 flex items-center gap-0.5 rounded-full bg-background/80 p-1 text-foreground shadow-[0_1px_2px_rgba(0,0,0,0.06),0_4px_16px_rgba(0,0,0,0.08)] ring-1 ring-foreground/10 backdrop-blur-md transition-opacity duration-200 dark:shadow-[0_4px_16px_rgba(0,0,0,0.4)] [@media(prefers-reduced-transparency:reduce)]:bg-background [@media(prefers-reduced-transparency:reduce)]:backdrop-blur-none",
						!ready && "pointer-events-none opacity-0",
						classNames?.controls,
					)}
				>
					<ControlButton
						label="Zoom out"
						disabled={!canZoomOut}
						onClick={() => step(-1)}
					>
						<Minus />
					</ControlButton>
					<motion.span
						aria-hidden="true"
						className="min-w-11 text-center font-medium text-xs tabular-nums"
					>
						{percent}
					</motion.span>
					<ControlButton
						label="Zoom in"
						disabled={!canZoomIn}
						onClick={() => step(1)}
					>
						<Plus />
					</ControlButton>
					<span
						aria-hidden="true"
						className="mx-0.5 h-4 w-px bg-foreground/12"
					/>
					<ControlButton
						label="Reset zoom"
						disabled={!ready || atFit}
						onClick={() => {
							reset(true);
							if (haptics) void haptic("light");
						}}
					>
						<RotateCcw />
					</ControlButton>
				</div>
			) : null}

			<span id={instructionsId} className="sr-only">
				{alt}. Press plus or minus to zoom, arrow keys to pan, and 0 to reset.
			</span>
			<span role="status" aria-live="polite" className="sr-only">
				{announcement}
			</span>
		</div>
	);
}

function ControlButton({
	label,
	className,
	...props
}: ComponentProps<"button"> & { label: string }) {
	return (
		<button
			type="button"
			aria-label={label}
			title={label}
			className={cn(
				"inline-flex size-7 shrink-0 items-center justify-center rounded-full text-foreground/80 outline-none transition-[background-color,color,transform,opacity] duration-150 ease-out focus-visible:ring-2 focus-visible:ring-ring active:scale-[0.94] disabled:pointer-events-none disabled:opacity-35 [&_svg]:size-3.5 [@media(hover:hover)_and_(pointer:fine)]:hover:bg-foreground/8 [@media(hover:hover)_and_(pointer:fine)]:hover:text-foreground",
				className,
			)}
			{...props}
		/>
	);
}
