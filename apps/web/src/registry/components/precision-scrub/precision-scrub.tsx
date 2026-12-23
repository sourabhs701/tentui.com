"use client";

import { useTiks } from "@rexa-developer/tiks/react";
import {
	AnimatePresence,
	type AnimationPlaybackControls,
	animate,
	cancelFrame,
	frame,
	motion,
	useMotionValue,
	useReducedMotion,
	useReducedMotionConfig,
} from "motion/react";
import {
	type ComponentProps,
	type KeyboardEvent,
	type PointerEvent,
	type ReactNode,
	type RefObject,
	useCallback,
	useEffect,
	useId,
	useLayoutEffect,
	useRef,
	useState,
} from "react";
import { useWebHaptics } from "web-haptics/react";
import { cn } from "@/lib/utils";

/** Opens the track into a ruler and spreads its ticks. No bounce: it tracks a hand. */
const openSpring = {
	type: "spring",
	bounce: 0,
	visualDuration: 0.28,
} as const;
/** Carries the thumb to a clicked spot, a snapped step, or a new `value`. */
const moveSpring = { type: "spring", bounce: 0, visualDuration: 0.2 } as const;
const easeOut = [0.23, 1, 0.32, 1] as const;

/** Thumb width and the clear gap on each side of it, in px. */
const THUMB_PX = 4;
const THUMB_GAP_PX = 4;
/** Half the width of the thumb's own grab area, in px. */
const GRAB_PX = 22;
/** Travel, in px, before a press becomes a drag. */
const DRAG_SLOP_PX = 3;
/** The same for a finger off the thumb, which is as likely to be scrolling the page. */
const TOUCH_SLOP_PX = 10;
/** How many times more sideways than vertical that finger must travel to scrub. */
const TOUCH_SIDEWAYS_RATIO = 1.5;
/** How far back past a zone's edge the pointer returns before the zone lets go. */
const ZONE_HYSTERESIS_PX = 6;
/** Movement back towards the track that is treated as hand wobble, in px. */
const RETURN_SLACK_PX = 16;
/** Share of each full-speed px spent closing the gap between thumb and pointer. */
const CATCH_UP = 0.5;
/** Tick spacing, in px, at which a level of ticks starts and finishes fading in. */
const TICK_FADE_PX = [5, 11] as const;
/** Tick levels drawn at once; more than this never fit between the fade limits. */
const TICK_LEVELS = 6;
/** Minimum ms between tick sounds, so a fast scrub never buzzes. */
const CUE_THROTTLE_MS = 40;
/** Wait, in ms, before the hint shows, so a plain click on the track doesn't flash it. */
const HINT_DELAY_MS = 150;
/** Space left between the tether and the pointer, in px. */
const TETHER_CLEARANCE_PX = 14;

/** Track heights in px: at rest, and opened into a ruler. */
const sizes = {
	sm: { thin: 6, thick: 24, thumb: 16, text: "text-xs", header: "h-4" },
	md: { thin: 8, thick: 32, thumb: 22, text: "text-sm", header: "h-5" },
	lg: { thin: 10, thick: 40, thumb: 28, text: "text-base", header: "h-6" },
} as const;

export interface PrecisionScrubZone {
	/** Px between the pointer and the track's edge, above or below, where the zone begins. */
	distance: number;
	/** Track travel per px of pointer travel: 1 follows the pointer, 0.25 is four times finer. */
	speed: number;
	/** Replaces the slider's label while the zone is active. */
	label: string;
}

export const defaultZones: PrecisionScrubZone[] = [
	{ distance: 0, speed: 1, label: "Full speed" },
	{ distance: 40, speed: 0.5, label: "Half speed" },
	{ distance: 90, speed: 0.25, label: "Quarter speed" },
	{ distance: 150, speed: 0.1, label: "Fine" },
];

export interface PrecisionScrubProps
	extends Omit<ComponentProps<"div">, "children" | "defaultValue" | "ref"> {
	/** Visible label, also the slider's accessible name. */
	label: string;
	/** Controlled value. */
	value?: number;
	/** Initial value when uncontrolled. Defaults to `min`. */
	defaultValue?: number;
	/** Called each time the value lands on a new step. */
	onValueChange?: (value: number) => void;
	/** Called once when a scrub is released, or a click or key press lands. */
	onValueCommit?: (value: number) => void;
	/** Called when a drag starts and ends, e.g. to pause playback. */
	onScrubbingChange?: (scrubbing: boolean) => void;
	/** Called when the pointer crosses into another speed zone. */
	onZoneChange?: (zone: PrecisionScrubZone) => void;
	min?: number;
	max?: number;
	step?: number;
	/** Moved by `Shift`+arrows and `PageUp`/`PageDown`. Defaults to a tenth of the range. */
	largeStep?: number;
	/** Speeds by distance from the track. The nearest one applies on the track itself. */
	zones?: PrecisionScrubZone[];
	/** Tick intervals in value units, each a multiple of the one before, e.g. `[1, 5, 15, 60]`. */
	ticks?: number[];
	/** Formats the readout and `aria-valuetext`. */
	format?: (value: number) => string;
	/** Shown in place of the label at the first speed. `null` keeps the label. */
	hint?: string | null;
	/** Shown under the track's start, e.g. the elapsed time. */
	startLabel?: ReactNode;
	/** Shown under the track's end, e.g. the time left. */
	endLabel?: ReactNode;
	size?: keyof typeof sizes;
	/** Tick as the ruler passes and when the speed changes. */
	sound?: boolean;
	/** Trigger haptics on supported devices. */
	haptics?: boolean;
	disabled?: boolean;
	/** Submits the value with a native form through a hidden input. */
	name?: string;
	className?: string;
}

function clamp(value: number, min: number, max: number) {
	return Math.min(Math.max(value, min), max);
}

function mix(from: number, to: number, amount: number) {
	return from + (to - from) * amount;
}

function decimalsOf(value: number) {
	const text = String(value);
	if (text.includes("e-")) return Number(text.split("e-")[1]);
	return text.split(".")[1]?.length ?? 0;
}

interface Scale {
	lower: number;
	upper: number;
	step: number;
	decimals: number;
	snap: (value: number) => number;
	fractionOf: (value: number) => number;
}

function buildScale(min: number, max: number, step: number): Scale {
	const lower = Number.isFinite(min) ? min : 0;
	const upper = Number.isFinite(max) ? Math.max(max, lower) : lower;
	const safeStep = Number.isFinite(step) && step > 0 ? step : 1;
	const decimals = Math.max(decimalsOf(safeStep), decimalsOf(lower));
	return {
		lower,
		upper,
		step: safeStep,
		decimals,
		snap: (value) => {
			if (!(value > lower)) return lower;
			if (value >= upper) return upper;
			const steps = Math.round(Number(((value - lower) / safeStep).toFixed(9)));
			const snapped = Number((lower + steps * safeStep).toFixed(decimals));
			// A step that doesn't divide the range still lets the end reach `max`.
			return snapped > upper || upper - value < Math.abs(snapped - value)
				? upper
				: snapped;
		},
		fractionOf: (value) =>
			upper > lower ? clamp((value - lower) / (upper - lower), 0, 1) : 0,
	};
}

/** 1, 5, 10, 50, 100… steps: every level divides the next, so ticks never shift. */
function defaultTicks({ lower, upper, step }: Scale) {
	const levels: number[] = [];
	for (let level = step, i = 0; level < upper - lower && i < 24; i++) {
		levels.push(level);
		level *= i % 2 === 0 ? 5 : 2;
	}
	return levels.length ? levels : [step];
}

/**
 * Styles for the track and thumb at a position (0 to 1) and openness (0 is the
 * thin bar, 1 the ruler). Drawn left to right; the track mirrors itself in RTL.
 */
function poseAt(
	position: number,
	opened: number,
	{ thin, thick, thumb }: { thin: number; thick: number; thumb: number },
) {
	const height = mix(thin, thick, opened);
	const inset = `${((thick - height) / 2).toFixed(2)}px`;
	const radius = `${Math.min(height / 2, 10).toFixed(2)}px`;
	// The track is two bars that stop short of the thumb on either side.
	const center = `${(position * 100).toFixed(4)}% + ${(THUMB_PX / 2 - position * THUMB_PX).toFixed(3)}px`;
	const clear = THUMB_PX / 2 + THUMB_GAP_PX;
	return {
		fill: `inset(${inset} calc(100% - (${center}) + ${clear}px) ${inset} 0px round ${radius})`,
		rest: `inset(${inset} 0px ${inset} calc(${center} + ${clear}px) round ${radius})`,
		carriage: `translateX(${(position * 100).toFixed(4)}%)`,
		thumb: `scaleY(${mix(thumb / (thick + 8), 1, opened).toFixed(4)})`,
	};
}

interface TickLevel {
	path: string;
	opacity: number;
}

/**
 * The visible ticks as one path per level. A level fades in once its ticks are
 * far enough apart and grows taller as they spread, so zooming never pops.
 */
function tickLevels({
	intervals,
	scale,
	value,
	origin,
	pxPerUnit,
	width,
	height,
}: {
	intervals: number[];
	scale: Scale;
	value: number;
	origin: number;
	pxPerUnit: number;
	width: number;
	height: number;
}): TickLevel[] {
	const [fadeFrom, fadeTo] = TICK_FADE_PX;
	const visible = intervals
		.filter((interval) => interval * pxPerUnit > fadeFrom)
		.slice(0, TICK_LEVELS);
	if (!visible.length || width <= 0) return [];
	const { lower, upper } = scale;
	const from = Math.max(lower, value - origin / pxPerUnit);
	const to = Math.min(upper, value + (width - origin) / pxPerUnit);

	return visible.map((interval, level) => {
		const spacing = interval * pxPerUnit;
		const coarser = visible[level + 1];
		const half = (height * mix(0.2, 0.56, clamp(spacing / 90, 0, 1))) / 2;
		const top = (height / 2 - half).toFixed(2);
		const bottom = (height / 2 + half).toFixed(2);
		let path = "";
		const last = Math.floor((to - lower) / interval + 1e-6);
		for (
			let index = Math.ceil((from - lower) / interval - 1e-6);
			index <= last;
			index++
		) {
			if (coarser) {
				// The coarser level already draws this one, taller.
				const ratio = (index * interval) / coarser;
				if (Math.abs(ratio - Math.round(ratio)) < 1e-6) continue;
			}
			const x = origin + (lower + index * interval - value) * pxPerUnit;
			path += `M${x.toFixed(2)} ${top}V${bottom}`;
		}
		return {
			path,
			opacity: clamp((spacing - fadeFrom) / (fadeTo - fadeFrom), 0, 1),
		};
	});
}

function Ticks({
	ref,
	className,
}: {
	ref: RefObject<SVGSVGElement | null>;
	className?: string;
}) {
	return (
		<svg
			ref={ref}
			aria-hidden="true"
			className={cn("absolute inset-0 size-full", className)}
			fill="none"
			stroke="currentColor"
			strokeWidth={1.25}
			strokeLinecap="round"
		>
			{Array.from({ length: TICK_LEVELS }, (_, level) => (
				<path key={level} />
			))}
		</svg>
	);
}

/** Bars that empty from the right as the speed drops. */
function ZoneMeter({ count, active }: { count: number; active: number }) {
	return (
		<span aria-hidden className="flex items-center gap-0.5">
			{Array.from({ length: count }, (_, index) => (
				<span
					key={index}
					className={cn(
						"h-2.5 w-[3px] rounded-full bg-foreground transition-opacity duration-150",
						index < count - active ? "opacity-100" : "opacity-20",
					)}
				/>
			))}
		</span>
	);
}

interface Drag {
	pointerId: number;
	/** Whether movement has passed the slop; before that it may still be a tap. */
	active: boolean;
	/** The press landed on the track, so the thumb goes to the pointer first. */
	jump: boolean;
	originX: number;
	originY: number;
	/** Last pointer position along the track, in local px from its start. */
	along: number;
	/** Unsnapped position along the track, 0 to 1. */
	raw: number;
	/** Px dragged past an end at the first speed; undone before the thumb moves. */
	over: number;
	startValue: number;
	/** Farthest and nearest distance since the pointer last changed direction. */
	peak: number;
	low: number;
	returning: boolean;
}

export function PrecisionScrub({
	label,
	value: valueProp,
	defaultValue,
	onValueChange,
	onValueCommit,
	onScrubbingChange,
	onZoneChange,
	min = 0,
	max = 100,
	step = 1,
	largeStep,
	zones: zonesProp = defaultZones,
	ticks,
	format,
	hint = "Pull away to slow down",
	startLabel,
	endLabel,
	size = "md",
	sound = true,
	haptics = true,
	disabled = false,
	name,
	className,
	...props
}: PrecisionScrubProps) {
	const sizeStyle = sizes[size];
	const { thick } = sizeStyle;
	const scale = buildScale(min, max, step);
	const { lower, upper } = scale;
	const span = upper - lower;
	const inactive = disabled || span <= 0;
	const intervals = ticks?.length
		? ticks.filter((tick) => tick > 0).sort((a, b) => a - b)
		: defaultTicks(scale);
	const zones = (zonesProp.length ? zonesProp : defaultZones)
		.filter((zone) => zone.speed > 0)
		.sort((a, b) => a.distance - b.distance);
	const bigStep =
		largeStep !== undefined && largeStep > 0
			? largeStep
			: Math.max(scale.step, Math.round(span / 10 / scale.step) * scale.step);

	const [internalValue, setInternalValue] = useState(() =>
		scale.snap(valueProp ?? defaultValue ?? lower),
	);
	const [scrubbing, setScrubbing] = useState(false);
	const [hinting, setHinting] = useState(false);
	const [zoneIndex, setZoneIndex] = useState(0);
	const [zoneDirection, setZoneDirection] = useState(1);
	// A scrub in progress wins over the `value` prop; it syncs on release.
	const value = scale.snap(
		valueProp !== undefined && !scrubbing ? valueProp : internalValue,
	);
	const valueText = format ? format(value) : value.toFixed(scale.decimals);

	const systemReducedMotion = useReducedMotion();
	const configReducedMotion = useReducedMotionConfig();
	const reducedMotion = Boolean(systemReducedMotion || configReducedMotion);
	const { trigger: haptic } = useWebHaptics();
	const { click: playClick, toggle: playToggle } = useTiks({
		// Sound stays on under reduced motion; only movement is reduced.
		respectReducedMotion: false,
	});

	const labelId = useId();
	const trackRef = useRef<HTMLDivElement>(null);
	const fillRef = useRef<HTMLDivElement>(null);
	const restRef = useRef<HTMLDivElement>(null);
	const fillTicksRef = useRef<SVGSVGElement>(null);
	const restTicksRef = useRef<SVGSVGElement>(null);
	const carriageRef = useRef<HTMLDivElement>(null);
	const thumbRef = useRef<HTMLDivElement>(null);
	const tetherRef = useRef<SVGSVGElement>(null);

	/** Distance still to travel to `target`, as a fraction of the track. */
	const lag = useMotionValue(0);
	/** 0 is the thin bar, 1 the open ruler. */
	const open = useMotionValue(0);
	/** How far the ruler's ticks are spread: the inverse of the speed. */
	const zoom = useMotionValue(1);
	const tether = useMotionValue(0);

	// The resting look for the server's HTML. Never changes, so React leaves the
	// styles `draw` writes alone.
	const [initialPose] = useState(() =>
		poseAt(scale.fractionOf(value), 0, sizeStyle),
	);

	const targetRef = useRef(scale.fractionOf(value));
	const valueRef = useRef(value);
	const zoneRef = useRef(0);
	const dragRef = useRef<Drag | null>(null);
	const pointerRef = useRef({ x: 0, y: 0 });
	const widthRef = useRef(0);
	const directionRef = useRef(1);
	const lastCueAtRef = useRef(Number.NEGATIVE_INFINITY);
	const moveRef = useRef<AnimationPlaybackControls | null>(null);

	/** Everything that moves is written here, once per frame, outside React. */
	const draw = () => {
		const position = clamp(targetRef.current + lag.get(), 0, 1);
		const opened = clamp(open.get(), 0, 1);
		const width = widthRef.current;

		const pose = poseAt(position, opened, sizeStyle);
		if (fillRef.current) fillRef.current.style.clipPath = pose.fill;
		if (restRef.current) restRef.current.style.clipPath = pose.rest;
		if (carriageRef.current)
			carriageRef.current.style.transform = pose.carriage;
		if (thumbRef.current) thumbRef.current.style.transform = pose.thumb;

		const travel = width - THUMB_PX;
		const along = THUMB_PX / 2 + position * travel;
		const levels =
			opened > 0.01 && span > 0
				? tickLevels({
						intervals,
						scale,
						value: lower + position * span,
						origin: along,
						pxPerUnit: (travel / span) * zoom.get(),
						width,
						height: thick,
					})
				: [];
		for (const svg of [fillTicksRef.current, restTicksRef.current]) {
			if (!svg) continue;
			svg.style.opacity = opened.toFixed(3);
			for (let level = 0; level < TICK_LEVELS; level++) {
				const path = svg.children[level];
				path?.setAttribute("d", levels[level]?.path ?? "");
				path?.setAttribute("opacity", (levels[level]?.opacity ?? 0).toFixed(3));
			}
		}

		// The tether follows the real pointer, so it isn't mirrored.
		drawTether(directionRef.current > 0 ? along : width - along);
	};

	/** A line from the thumb to the pointer, with a bead at every zone it crosses. */
	const drawTether = (thumbX: number) => {
		const svg = tetherRef.current;
		if (!svg) return;
		const amount = clamp(tether.get(), 0, 1);
		const { x, y } = pointerRef.current;
		const side = Math.sign(y) || 1;
		const distance = Math.max(0, Math.abs(y) - thick / 2);
		const startY = side * (thick / 2 + 8);
		const dx = x - thumbX;
		const dy = y - startY;
		const length = Math.hypot(dx, dy);
		const visible = (length - TETHER_CLEARANCE_PX) * amount;
		const shown =
			amount > 0.01 && distance > 12 && visible > 0
				? amount * clamp((distance - 12) / 20, 0, 1)
				: 0;
		svg.style.opacity = shown.toFixed(3);
		if (shown === 0) return;
		const middle = thick / 2;
		const reach = visible / length;
		const [line, ...beads] = Array.from(svg.children);
		line?.setAttribute(
			"d",
			`M${thumbX.toFixed(2)} ${(middle + startY).toFixed(2)}L${(thumbX + dx * reach).toFixed(2)} ${(middle + startY + dy * reach).toFixed(2)}`,
		);
		beads.forEach((bead, index) => {
			const zone = zones[index + 1];
			if (!zone) return;
			const at = (side * (thick / 2 + zone.distance) - startY) / dy;
			const crossed = at > 0 && at < reach;
			bead.setAttribute("cx", (thumbX + dx * at).toFixed(2));
			bead.setAttribute("cy", (middle + startY + dy * at).toFixed(2));
			bead.setAttribute("opacity", crossed ? "1" : "0");
		});
	};

	const drawRef = useRef(draw);
	const [schedule] = useState(() => {
		const run = () => drawRef.current();
		return Object.assign(() => frame.render(run), {
			cancel: () => cancelFrame(run),
		});
	});

	// Redraw after every render too: size, range or tick changes land at once.
	useLayoutEffect(() => {
		drawRef.current = draw;
		valueRef.current = value;
		draw();
	});

	useEffect(() => {
		const stops = [lag, open, zoom, tether].map((motionValue) =>
			motionValue.on("change", schedule),
		);
		return () => {
			for (const stop of stops) stop();
			schedule.cancel();
			moveRef.current?.stop();
		};
	}, [lag, open, zoom, tether, schedule]);

	useLayoutEffect(() => {
		const track = trackRef.current;
		if (!track) return;
		const measure = () => {
			widthRef.current = track.offsetWidth;
			directionRef.current =
				getComputedStyle(track).direction === "rtl" ? -1 : 1;
			drawRef.current();
		};
		measure();
		const observer = new ResizeObserver(measure);
		observer.observe(track);
		return () => observer.disconnect();
	}, []);

	/** Moves the thumb to `next`, starting from wherever it is on screen now. */
	const moveTo = useCallback(
		(next: number, animated: boolean) => {
			const from = targetRef.current + lag.get();
			targetRef.current = next;
			moveRef.current?.stop();
			moveRef.current = null;
			if (animated && !reducedMotion && from !== next) {
				lag.jump(from - next);
				moveRef.current = animate(lag, 0, moveSpring);
			} else {
				lag.jump(0);
			}
			schedule();
		},
		[lag, reducedMotion, schedule],
	);

	const transitionTo = useCallback(
		(target: typeof open, next: number) => {
			if (reducedMotion) target.jump(next);
			else animate(target, next, openSpring);
			schedule();
		},
		[reducedMotion, schedule],
	);

	// The thumb follows the value; scrubs move it themselves. Checked after every
	// render, so a change the parent turns down also puts the thumb back.
	useEffect(() => {
		const fraction = scale.fractionOf(value);
		if (dragRef.current?.active || targetRef.current === fraction) return;
		// Playback nudges the value constantly; only larger changes glide.
		moveTo(fraction, Math.abs(targetRef.current - fraction) > 0.01);
	});

	useEffect(() => {
		if (!scrubbing) return;
		const timer = window.setTimeout(() => setHinting(true), HINT_DELAY_MS);
		return () => {
			window.clearTimeout(timer);
			setHinting(false);
		};
	}, [scrubbing]);

	const cue = (kind: "tick" | "zone" | "limit") => {
		if (document.visibilityState === "hidden") return;
		const now = performance.now();
		if (kind === "tick" && now - lastCueAtRef.current < CUE_THROTTLE_MS) return;
		lastCueAtRef.current = now;
		if (sound) {
			if (kind === "tick") playClick();
			else playToggle(kind === "zone");
		}
		if (haptics) {
			void haptic(
				kind === "tick" ? "selection" : kind === "zone" ? "light" : "rigid",
			);
		}
	};

	const setValue = (next: number) => {
		if (next === valueRef.current) return false;
		valueRef.current = next;
		setInternalValue(next);
		onValueChange?.(next);
		return true;
	};

	const setZone = (index: number) => {
		const zone = zones[index];
		if (index === zoneRef.current || !zone) return;
		setZoneDirection(index > zoneRef.current ? 1 : -1);
		zoneRef.current = index;
		setZoneIndex(index);
		transitionTo(zoom, (zones[0]?.speed ?? 1) / zone.speed);
		cue("zone");
		onZoneChange?.(zone);
	};

	/** Pointer position in the track's own px, so CSS zoom and transforms don't matter. */
	const locate = (event: { clientX: number; clientY: number }) => {
		const track = trackRef.current;
		if (!track) return { along: 0, distance: 0, ratio: 1 };
		const rect = track.getBoundingClientRect();
		const ratio = rect.width / (track.offsetWidth || 1) || 1;
		const x = (event.clientX - rect.left) / ratio;
		const y = (event.clientY - rect.top - rect.height / 2) / ratio;
		pointerRef.current = { x, y };
		return {
			along: directionRef.current > 0 ? x : track.offsetWidth - x,
			distance: Math.max(0, Math.abs(y) - thick / 2),
			ratio,
		};
	};

	const travelPx = () => Math.max(1, widthRef.current - THUMB_PX);
	const fractionAt = (along: number) =>
		clamp((along - THUMB_PX / 2) / travelPx(), 0, 1);

	/** The zone for a distance; the current one holds on slightly past its edge. */
	const zoneAt = (distance: number) => {
		let index = 0;
		zones.forEach((zone, i) => {
			const slack = i <= zoneRef.current ? ZONE_HYSTERESIS_PX : 0;
			if (i > 0 && distance >= zone.distance - slack) index = i;
		});
		return index;
	};

	const beginScrub = (drag: Drag, animated: boolean) => {
		drag.active = true;
		if (drag.jump) {
			drag.raw = fractionAt(drag.along);
			moveTo(drag.raw, animated);
		} else {
			drag.raw = targetRef.current;
		}
		setInternalValue(valueRef.current);
		setScrubbing(true);
		transitionTo(open, 1);
		transitionTo(tether, 1);
		onScrubbingChange?.(true);
	};

	const scrubTo = (drag: Drag, along: number, distance: number) => {
		const travel = travelPx();
		const speed = zones[zoneRef.current]?.speed ?? 1;
		let delta = along - drag.along;
		drag.along = along;
		/** How far the pointer is ahead of the thumb, in px. */
		const gapFrom = (raw: number) =>
			along - THUMB_PX / 2 - raw * travel - drag.over;

		if (zoneRef.current === 0) {
			// Past an end the thumb waits until the pointer is back over it.
			if (drag.over !== 0) {
				const next = drag.over + delta;
				if (Math.sign(next) === Math.sign(drag.over)) {
					drag.over = next;
					delta = 0;
				} else {
					drag.over = 0;
					delta = next;
				}
			}
			const gap = gapFrom(drag.raw) - delta;
			const catchUp =
				Math.sign(gap) * Math.min(Math.abs(gap), Math.abs(delta) * CATCH_UP);
			const next = drag.raw + (delta * speed + catchUp) / travel;
			drag.raw = clamp(next, 0, 1);
			drag.over += (next - drag.raw) * travel;
		} else {
			drag.over = 0;
			drag.raw = clamp(drag.raw + (delta * speed) / travel, 0, 1);
		}

		// Coming back to the track closes the gap the slow zones opened, in step
		// with the return. Wobble is ignored so it never nudges a fine value.
		if (drag.returning) {
			if (distance < drag.low) {
				const share = (drag.low - distance) / drag.low;
				drag.raw = clamp(drag.raw + (gapFrom(drag.raw) * share) / travel, 0, 1);
				drag.low = distance;
			} else if (distance > drag.low + RETURN_SLACK_PX) {
				drag.returning = false;
				drag.peak = distance;
			}
		} else {
			drag.peak = Math.max(drag.peak, distance);
			if (distance < drag.peak - RETURN_SLACK_PX) {
				drag.returning = true;
				drag.low = distance;
			}
		}

		// Tick on the lines the ruler shows at this speed, and at both ends.
		const before = targetRef.current;
		targetRef.current = drag.raw;
		schedule();
		if (drag.raw !== before) {
			const pxPerUnit = (travel / span) * ((zones[0]?.speed ?? 1) / speed);
			const interval =
				intervals.find((tick) => tick * pxPerUnit >= TICK_FADE_PX[1]) ?? span;
			if (drag.raw === 0 || drag.raw === 1) cue("limit");
			else if (
				Math.floor((before * span) / interval) !==
				Math.floor((drag.raw * span) / interval)
			) {
				cue("tick");
			}
		}
		setValue(scale.snap(lower + drag.raw * span));
	};

	const endScrub = (cancelled = false) => {
		const drag = dragRef.current;
		dragRef.current = null;
		if (!drag?.active) return;
		if (cancelled) setValue(drag.startValue);
		const settled = valueRef.current;
		// Settle on the step under the thumb and fold the ruler away.
		moveTo(scale.fractionOf(settled), true);
		transitionTo(open, 0);
		transitionTo(zoom, 1);
		if (reducedMotion) tether.jump(0);
		else animate(tether, 0, { duration: 0.18, ease: easeOut });
		zoneRef.current = 0;
		setZoneIndex(0);
		setZoneDirection(1);
		setScrubbing(false);
		onScrubbingChange?.(false);
		if (!cancelled && settled !== drag.startValue) onValueCommit?.(settled);
	};

	const handlePointerDown = (event: PointerEvent<HTMLDivElement>) => {
		if (inactive || event.button !== 0 || dragRef.current) return;
		const track = event.currentTarget;
		track.setPointerCapture(event.pointerId);
		const { along, distance } = locate(event);
		const thumbAt = THUMB_PX / 2 + (targetRef.current + lag.get()) * travelPx();
		const drag: Drag = {
			pointerId: event.pointerId,
			active: false,
			jump: Math.abs(along - thumbAt) > GRAB_PX,
			originX: event.clientX,
			originY: event.clientY,
			along,
			raw: targetRef.current,
			over: 0,
			startValue: valueRef.current,
			peak: distance,
			low: distance,
			returning: false,
		};
		dragRef.current = drag;
		// A mouse press on the track responds at once. A finger might be about to
		// scroll the page, so touch waits for a tap or a sideways drag.
		if (drag.jump && event.pointerType !== "touch") {
			beginScrub(drag, true);
			if (setValue(scale.snap(lower + drag.raw * span))) cue("tick");
		}
	};

	const handlePointerMove = (event: PointerEvent<HTMLDivElement>) => {
		const drag = dragRef.current;
		if (!drag || drag.pointerId !== event.pointerId) return;
		const { along, distance } = locate(event);
		if (!drag.active) {
			const dx = Math.abs(event.clientX - drag.originX);
			const dy = Math.abs(event.clientY - drag.originY);
			// Off the thumb, a finger scrolls the page unless it clearly goes sideways.
			const scrollable = drag.jump && event.pointerType === "touch";
			const slop = scrollable ? TOUCH_SLOP_PX : DRAG_SLOP_PX;
			if (Math.hypot(dx, dy) < slop) return;
			if (scrollable && dx < dy * TOUCH_SIDEWAYS_RATIO) return;
			if (drag.jump) drag.along = along;
			beginScrub(drag, true);
		}
		// Shift is the finest speed without having to pull away.
		setZone(event.shiftKey ? zones.length - 1 : zoneAt(distance));
		scrubTo(drag, along, distance);
	};

	const handlePointerUp = (event: PointerEvent<HTMLDivElement>) => {
		const drag = dragRef.current;
		if (!drag || drag.pointerId !== event.pointerId) return;
		if (!drag.active && drag.jump) {
			dragRef.current = null;
			// Past the slop it was a short swipe, not a tap on the track.
			const moved = Math.hypot(
				event.clientX - drag.originX,
				event.clientY - drag.originY,
			);
			if (moved >= TOUCH_SLOP_PX) return;
			const next = scale.snap(lower + fractionAt(drag.along) * span);
			moveTo(scale.fractionOf(next), true);
			if (setValue(next)) {
				cue("tick");
				onValueCommit?.(next);
			}
			return;
		}
		endScrub();
	};

	const handlePointerCancel = (event: PointerEvent<HTMLDivElement>) => {
		// The browser took the gesture over, so the scrub wasn't meant.
		if (dragRef.current?.pointerId === event.pointerId) endScrub(true);
	};

	const handleKeyDown = (event: KeyboardEvent<HTMLDivElement>) => {
		if (inactive) return;
		if (dragRef.current) {
			if (event.key === "Escape") {
				event.preventDefault();
				event.stopPropagation();
				endScrub(true);
			}
			return;
		}
		const current = valueRef.current;
		const by = event.shiftKey ? bigStep : scale.step;
		const forward = directionRef.current;
		const moves: Record<string, number> = {
			ArrowRight: current + by * forward,
			ArrowLeft: current - by * forward,
			ArrowUp: current + by,
			ArrowDown: current - by,
			PageUp: current + bigStep,
			PageDown: current - bigStep,
			Home: lower,
			End: upper,
		};
		const target = moves[event.key];
		if (target === undefined || event.metaKey || event.ctrlKey || event.altKey)
			return;
		event.preventDefault();
		const next = scale.snap(target);
		if (next === current) {
			if (!event.repeat) cue("limit");
			return;
		}
		// Keys repeat fast, so the thumb jumps instead of chasing them.
		moveTo(scale.fractionOf(next), false);
		setValue(next);
		cue("tick");
		onValueCommit?.(next);
	};

	// iOS can still scroll the page under a captured pointer; block it mid-scrub.
	useEffect(() => {
		const track = trackRef.current;
		if (!track) return;
		const onTouchMove = (event: TouchEvent) => {
			if (dragRef.current?.active && event.cancelable) event.preventDefault();
		};
		track.addEventListener("touchmove", onTouchMove, { passive: false });
		return () => track.removeEventListener("touchmove", onTouchMove);
	}, []);

	const zone = zones[zoneIndex];
	const status = zoneIndex > 0 ? zone?.label : hinting ? hint : null;

	return (
		<div
			data-slot="precision-scrub"
			data-scrubbing={scrubbing || undefined}
			data-disabled={disabled || undefined}
			className={cn(
				"group/precision-scrub flex w-full select-none flex-col gap-1.5 data-disabled:opacity-50",
				sizeStyle.text,
				className,
			)}
			{...props}
		>
			<div
				className={cn(
					"flex items-center justify-between gap-4 font-medium leading-none",
					sizeStyle.header,
				)}
			>
				<div className="relative flex h-full min-w-0 flex-1 items-center">
					{/* The name stays mounted for the slider while the speed covers it. */}
					<motion.span
						id={labelId}
						initial={false}
						animate={{ opacity: status ? 0 : 1 }}
						transition={{ duration: 0.16, ease: status ? easeOut : "easeIn" }}
						className="truncate py-1 leading-tight"
					>
						{label}
					</motion.span>
					<AnimatePresence initial={false} custom={zoneDirection}>
						{status ? (
							<motion.span
								key={status}
								aria-hidden
								data-slot="precision-scrub-speed"
								custom={zoneDirection}
								variants={{
									enter: (direction: number) => ({
										opacity: 0,
										y: reducedMotion ? 0 : direction * 8,
										filter: reducedMotion ? "blur(0px)" : "blur(2px)",
									}),
									// Holds back at first, while the outgoing text clears.
									shown: { opacity: [0, 0, 1], y: 0, filter: "blur(0px)" },
									leave: (direction: number) => ({
										opacity: 0,
										y: reducedMotion ? 0 : direction * -8,
										filter: reducedMotion ? "blur(0px)" : "blur(2px)",
										transition: { duration: 0.12, ease: easeOut },
									}),
								}}
								initial="enter"
								animate="shown"
								exit="leave"
								transition={{ duration: 0.18, ease: easeOut }}
								className={cn(
									"absolute inset-y-0 left-0 flex max-w-full items-center gap-2 rtl:right-0 rtl:left-auto",
									zoneIndex === 0 && "text-muted-foreground",
								)}
							>
								<ZoneMeter count={zones.length} active={zoneIndex} />
								<span className="truncate py-1 leading-tight">{status}</span>
							</motion.span>
						) : null}
					</AnimatePresence>
				</div>
				<span
					aria-hidden
					data-slot="precision-scrub-value"
					className="shrink-0 tabular-nums"
				>
					{valueText}
				</span>
			</div>

			<div
				ref={trackRef}
				role="slider"
				tabIndex={inactive ? -1 : 0}
				aria-labelledby={labelId}
				aria-orientation="horizontal"
				aria-valuemin={lower}
				aria-valuemax={upper}
				aria-valuenow={value}
				aria-valuetext={valueText}
				aria-disabled={inactive || undefined}
				data-slot="precision-scrub-track"
				onPointerDown={handlePointerDown}
				onPointerMove={handlePointerMove}
				onPointerUp={handlePointerUp}
				onPointerCancel={handlePointerCancel}
				onLostPointerCapture={handlePointerCancel}
				onKeyDown={handleKeyDown}
				onContextMenu={(event) => {
					if (dragRef.current) event.preventDefault();
				}}
				className="group/precision-scrub-track relative cursor-pointer touch-pan-y outline-none [-webkit-touch-callout:none] group-data-disabled/precision-scrub:pointer-events-none group-data-scrubbing/precision-scrub:cursor-grabbing"
				style={{ height: thick }}
			>
				{/* Keeps the hit target at least 44px tall. */}
				<span
					aria-hidden
					className="absolute inset-x-0"
					style={{
						top: Math.min(0, (thick - 44) / 2),
						bottom: Math.min(0, (thick - 44) / 2),
					}}
				/>
				{/* Drawn left to right and mirrored, so the server's HTML is right in RTL too. */}
				<div className="absolute inset-0 rtl:-scale-x-100">
					<div
						ref={restRef}
						data-slot="precision-scrub-rest"
						className="absolute inset-0 bg-foreground/10 text-foreground/60"
						style={{ clipPath: initialPose.rest }}
					>
						<Ticks ref={restTicksRef} />
					</div>
					<div
						ref={fillRef}
						data-slot="precision-scrub-fill"
						className="absolute inset-0 bg-foreground text-background/70"
						style={{ clipPath: initialPose.fill }}
					>
						<Ticks ref={fillTicksRef} />
					</div>
					{/* As wide as the thumb's travel, so moving it by its own width spans the track. */}
					<div
						ref={carriageRef}
						className="pointer-events-none absolute inset-y-0 left-0"
						style={{
							width: `calc(100% - ${THUMB_PX}px)`,
							transform: initialPose.carriage,
						}}
					>
						<div
							className="absolute inset-y-0 left-0"
							style={{ width: THUMB_PX }}
						>
							{/* Pulling straight down from the thumb scrubs instead of scrolling. */}
							<span
								className="pointer-events-auto absolute -inset-y-1.5 cursor-grab touch-none group-data-scrubbing/precision-scrub:cursor-grabbing"
								style={{
									left: THUMB_PX / 2 - GRAB_PX,
									right: THUMB_PX / 2 - GRAB_PX,
								}}
							/>
							<div
								ref={thumbRef}
								data-slot="precision-scrub-thumb"
								className="absolute inset-x-0 -inset-y-1 rounded-full bg-foreground group-focus-visible/precision-scrub-track:ring-3 group-focus-visible/precision-scrub-track:ring-ring/60"
								style={{ transform: initialPose.thumb }}
							/>
						</div>
					</div>
				</div>
				<svg
					ref={tetherRef}
					aria-hidden="true"
					data-slot="precision-scrub-tether"
					className="pointer-events-none absolute inset-0 z-10 size-full overflow-visible text-foreground"
					style={{ opacity: 0 }}
				>
					<path
						stroke="currentColor"
						strokeWidth={1.5}
						strokeLinecap="round"
						strokeOpacity={0.35}
					/>
					{zones.slice(1).map((item) => (
						<circle key={item.distance} r={2.5} fill="currentColor" />
					))}
				</svg>
			</div>

			{startLabel != null || endLabel != null ? (
				<div className="flex justify-between gap-4 text-muted-foreground text-xs tabular-nums">
					<span>{startLabel}</span>
					<span>{endLabel}</span>
				</div>
			) : null}

			{name ? (
				<input type="hidden" name={name} value={value} disabled={inactive} />
			) : null}
		</div>
	);
}

export default PrecisionScrub;
