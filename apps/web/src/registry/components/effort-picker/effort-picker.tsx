"use client";

import { useTiks } from "@rexa-developer/tiks/react";
import {
	type AnimationPlaybackControls,
	animate,
	isMotionValue,
	type MotionValue,
	motion,
	useInView,
	useMotionValue,
	useReducedMotion,
	useReducedMotionConfig,
	useSpring,
	useTransform,
	useVelocity,
} from "motion/react";
import {
	type ComponentProps,
	type KeyboardEvent,
	type PointerEvent,
	type ReactNode,
	useCallback,
	useEffect,
	useId,
	useRef,
	useState,
} from "react";
import { useWebHaptics } from "web-haptics/react";
import { cn } from "@/lib/utils";

/**
 * Carries the character to a stop. Set by stiffness, because Motion drops the
 * release speed on timed springs.
 */
const stopSpring = { type: "spring", stiffness: 320, damping: 26 } as const;
/** Catches up with a pointer that pressed far from the character. */
const catchSpring = {
	type: "spring",
	visualDuration: 0.16,
	bounce: 0,
} as const;
const pressSpring = {
	type: "spring",
	visualDuration: 0.18,
	bounce: 0.3,
} as const;

/** Mouse travel, in px, before a press on the character moves it. */
const MOUSE_SLOP_PX = 3;
/** Touch travel, in px, before a swipe on the track is a drag or a scroll. */
const TOUCH_SLOP_PX = 10;
/** How far past the midpoint, in stops, a drag must go to change level. */
const STICKY = 0.08;
/** The most a drag can pull past either end, in stops. */
const GIVE = 0.16;
/** Speed of the bump that answers a key pressed at an end, in stops per second. */
const BUMP_VELOCITY = 3.2;
/** Pauses between blinks. A fixed pattern, long enough not to be noticed. */
const BLINK_GAPS_MS = [3200, 4600, 2700, 5600, 3900];

const sizes = {
	sm: "text-xs [--effort-size:2.5rem]",
	md: "text-sm [--effort-size:3.5rem]",
	lg: "text-base [--effort-size:4.75rem]",
} as const;

/** Asleep, content, focused, all in. Any number of levels is mixed from these. */
const MOOD_COLORS = ["#9fb6dc", "#7ccf9b", "#ffc247", "#ff6b3d"];

export interface EffortLevel<Value extends string = string> {
	value: Value;
	/** Shown under the stop, and the radio's accessible name. */
	label: string;
	/** Shown under the picker while this level is selected. */
	description?: string;
	/** Any CSS color. Defaults to a mix from calm blue to hot orange. */
	color?: string;
}

export type DefaultEffort = "low" | "medium" | "high" | "max";

export const defaultEffortLevels: readonly EffortLevel<DefaultEffort>[] = [
	{ value: "low", label: "Low" },
	{ value: "medium", label: "Medium" },
	{ value: "high", label: "High" },
	{ value: "max", label: "Max" },
];

export interface EffortPickerProps<Value extends string = DefaultEffort>
	extends Omit<
		ComponentProps<"div">,
		"children" | "defaultValue" | "onChange" | "role"
	> {
	/** Accessible name of the group. */
	label?: string;
	/** Levels from lowest to highest. Defaults to low, medium, high and max. */
	levels?: readonly EffortLevel<Value>[];
	/** Controlled value. */
	value?: Value;
	/** Initial value when uncontrolled. Defaults to the lowest level. */
	defaultValue?: Value;
	/** Called each time the level changes, also in the middle of a drag. */
	onValueChange?: (value: Value) => void;
	/** Called once a drag is let go, or a tap or key press lands. */
	onValueCommit?: (value: Value) => void;
	/**
	 * Draws your own glyph in place of the character. `intensity` runs from 0 to 1
	 * and moves smoothly with the drag.
	 */
	glyph?: (intensity: MotionValue<number>) => ReactNode;
	/** Hides the labels under the stops. They stay available to screen readers. */
	hideLabels?: boolean;
	size?: keyof typeof sizes;
	/** Let the character blink while it waits. */
	blink?: boolean;
	/** Play a click per level and a pop at the top one. */
	sound?: boolean;
	/** Trigger haptics on supported devices. */
	haptics?: boolean;
	disabled?: boolean;
	/** Submits the value with a native form. */
	name?: string;
}

function clamp(value: number, min: number, max: number) {
	return Math.min(Math.max(value, min), max);
}

/** Reads a list of evenly spaced stops at `t`, from 0 to 1. */
function sample(stops: readonly number[], t: number) {
	const at = clamp(t, 0, 1) * (stops.length - 1);
	const index = Math.min(Math.floor(at), stops.length - 2);
	const mix = at - index;
	return stops[index] * (1 - mix) + stops[index + 1] * mix;
}

/** Mixes in CSS, so theme variables and any color space work. */
function sampleColor(colors: readonly string[], t: number) {
	if (colors.length === 1) return colors[0];
	const at = clamp(t, 0, 1) * (colors.length - 1);
	const index = Math.min(Math.floor(at), colors.length - 2);
	const mix = at - index;
	if (mix < 0.001) return colors[index];
	if (mix > 0.999) return colors[index + 1];
	return `color-mix(in oklab, ${colors[index + 1]} ${(mix * 100).toFixed(1)}%, ${colors[index]})`;
}

/** Slows the character near each stop, so a drag feels its way from one to the next. */
function magnetize(position: number) {
	const stop = Math.round(position);
	const offset = (position - stop) * 2;
	return stop + (Math.sign(offset) * Math.abs(offset) ** 1.7) / 2;
}

/** The pointer position that puts the character at `position`. */
function unmagnetize(position: number) {
	const stop = Math.round(position);
	const offset = (position - stop) * 2;
	return stop + (Math.sign(offset) * Math.abs(offset) ** (1 / 1.7)) / 2;
}

/** Rubber band: approaches `GIVE` however far the pointer goes. */
function give(over: number) {
	return Math.sign(over) * GIVE * (1 - 1 / (Math.abs(over) / 0.5 + 1));
}

/**
 * The character's pose, asleep to all in. Units are a 120-wide box whose ground
 * is y = 0, so whatever shape it takes, it stands on the track.
 */
const POSE = {
	halfWidth: [52, 43, 42, 45],
	halfHeight: [31, 42, 45, 45],
	lift: [23, 40, 43, 49],
	/** 2 is round, higher is squarer. */
	squareness: [2.1, 2, 3.1, 2],
	spikes: [0, 0, 0, 0.12],
	/** Up from the middle of the body. */
	eyeLift: [3, 5, 7, 8],
	eyeGap: [17, 14, 15, 15],
	eyeWidth: [7.5, 5.5, 6, 8],
	eyeHeight: [7, 8, 8, 10.5],
	/** How much of the eye the lid covers from above. */
	lid: [0.7, 0, 0.2, 0.14],
	/** Lid slope towards the nose: worried below 0, determined above. */
	frown: [-0.1, 0, 0.26, 0.42],
	mouthWidth: [4, 10, 9, 19],
	/** Curve of the upper lip, then of the lower one. */
	mouthTop: [-3, 9, 2, 3],
	mouthBottom: [5, 9.5, 2.5, 34],
	mouthDrop: [12, 9, 12, 7],
	teeth: [0, 0, 0, 1],
} as const;

const BODY_POINTS = 88;
const EYE_POINTS = 24;
const SPIKE_COUNT = 11;

type Point = readonly [number, number];

const fixed = (value: number) => Number(value.toFixed(1));

/** A closed curve through the midpoints, so few points still look round. */
function toSmoothPath(points: Point[]) {
	const middle = (a: Point, b: Point) =>
		`${fixed((a[0] + b[0]) / 2)} ${fixed((a[1] + b[1]) / 2)}`;
	let path = `M${middle(points[points.length - 1], points[0])}`;
	for (let index = 0; index < points.length; index++) {
		const point = points[index];
		const next = points[(index + 1) % points.length];
		path += `Q${fixed(point[0])} ${fixed(point[1])} ${middle(point, next)}`;
	}
	return `${path}Z`;
}

function drawFace(intensity: number, blink: number, turn: number) {
	const at = (key: keyof typeof POSE) => sample(POSE[key], intensity);
	const centerY = -at("lift");
	const halfWidth = at("halfWidth");
	const halfHeight = at("halfHeight");
	const power = 2 / at("squareness");
	const spikes = at("spikes");

	const body: Point[] = [];
	for (let index = 0; index < BODY_POINTS; index++) {
		const angle = (index / BODY_POINTS) * Math.PI * 2 - Math.PI / 2;
		const cos = Math.cos(angle);
		const sin = Math.sin(angle);
		const reach =
			1 + spikes * Math.cos(SPIKE_COUNT * (angle + Math.PI / 2)) - spikes / 2;
		body.push([
			Math.sign(cos) * Math.abs(cos) ** power * halfWidth * reach,
			// The ground is solid: a low body spreads over it.
			Math.min(
				0,
				centerY + Math.sign(sin) * Math.abs(sin) ** power * halfHeight * reach,
			),
		]);
	}

	const faceX = turn * 9;
	const eyeWidth = at("eyeWidth");
	const eyeHeight = at("eyeHeight");
	const eyeY = centerY - at("eyeLift");
	const lid = at("lid") + (0.86 - at("lid")) * blink;
	const frown = at("frown") * (1 - blink);
	const eyes = [-1, 1]
		.map((side) => {
			const eyeX = faceX + side * at("eyeGap");
			const points: Point[] = [];
			for (let index = 0; index < EYE_POINTS; index++) {
				const angle = (index / EYE_POINTS) * Math.PI * 2;
				const x = Math.cos(angle) * eyeWidth;
				const lidY = -eyeHeight + lid * eyeHeight * 2 - x * side * frown;
				points.push([
					eyeX + x,
					eyeY + clamp(Math.sin(angle) * eyeHeight, lidY, eyeHeight),
				]);
			}
			return toSmoothPath(points);
		})
		.join("");

	const mouthX = faceX * 1.15;
	const mouthY = centerY + at("mouthDrop");
	const mouthWidth = at("mouthWidth");
	const top = at("mouthTop");
	const bottom = at("mouthBottom");
	const mouth = `M${fixed(mouthX - mouthWidth)} ${fixed(mouthY)}Q${fixed(mouthX)} ${fixed(mouthY + top)} ${fixed(mouthX + mouthWidth)} ${fixed(mouthY)}Q${fixed(mouthX)} ${fixed(mouthY + bottom)} ${fixed(mouthX - mouthWidth)} ${fixed(mouthY)}Z`;
	const bite = at("teeth");
	const teethWidth = mouthWidth * 0.86;
	const teeth = `M${fixed(mouthX - teethWidth)} ${fixed(mouthY + 0.6)}Q${fixed(mouthX)} ${fixed(mouthY + top)} ${fixed(mouthX + teethWidth)} ${fixed(mouthY + 0.6)}Q${fixed(mouthX)} ${fixed(mouthY + top + 13 * bite)} ${fixed(mouthX - teethWidth)} ${fixed(mouthY + 0.6)}Z`;

	return { body: toSmoothPath(body), eyes, mouth, teeth, bite };
}

function useReduceMotion() {
	const system = useReducedMotion();
	const config = useReducedMotionConfig();
	return Boolean(system || config);
}

function FaceArt({
	intensity,
	turn,
	blink,
}: {
	intensity: MotionValue<number>;
	/** Where it looks: -1 left, 1 right. */
	turn?: MotionValue<number>;
	blink: boolean;
}) {
	const ref = useRef<SVGSVGElement>(null);
	const reduceMotion = useReduceMotion();
	const inView = useInView(ref);
	const lids = useMotionValue(0);
	const pose = useTransform(() =>
		drawFace(intensity.get(), lids.get(), turn?.get() ?? 0),
	);
	const body = useTransform(pose, (drawn) => drawn.body);
	const eyes = useTransform(pose, (drawn) => drawn.eyes);
	const mouth = useTransform(pose, (drawn) => drawn.mouth);
	const teeth = useTransform(pose, (drawn) => drawn.teeth);
	const teethOpacity = useTransform(pose, (drawn) => drawn.bite);

	const blinking = blink && inView && !reduceMotion;
	useEffect(() => {
		if (!blinking) return;
		let turnOf = 0;
		let timer = 0;
		let controls: AnimationPlaybackControls | undefined;
		const next = () => {
			timer = window.setTimeout(
				() => {
					controls = animate(lids, [0, 1, 1, 0], {
						duration: 0.2,
						times: [0, 0.35, 0.5, 1],
					});
					turnOf += 1;
					next();
				},
				BLINK_GAPS_MS[turnOf % BLINK_GAPS_MS.length],
			);
		};
		next();
		return () => {
			window.clearTimeout(timer);
			controls?.stop();
			lids.jump(0);
		};
	}, [blinking, lids]);

	return (
		<svg
			ref={ref}
			viewBox="-60 -112 120 112"
			aria-hidden="true"
			className="block size-full overflow-visible"
		>
			<motion.path
				data-slot="effort-face-body"
				d={body}
				className="fill-(--effort-color) forced-colors:stroke-[CanvasText]"
			/>
			<g className="fill-stone-950 stroke-stone-950" strokeLinejoin="round">
				<motion.path data-slot="effort-face-eyes" d={eyes} strokeWidth={1.5} />
				<motion.path
					data-slot="effort-face-mouth"
					d={mouth}
					strokeWidth={3.5}
				/>
			</g>
			<motion.path d={teeth} opacity={teethOpacity} className="fill-white" />
		</svg>
	);
}

export interface EffortFaceProps extends Omit<ComponentProps<"span">, "color"> {
	/** Mood from 0, asleep, to 1, all in. A new number is morphed to. */
	intensity: number | MotionValue<number>;
	/** Any CSS color. Defaults to the same mix as the picker. */
	color?: string;
	/** Let it blink while it waits. */
	blink?: boolean;
}

/** The character by itself, for a trigger, a badge, or a message. Decorative. */
export function EffortFace({
	intensity,
	color,
	blink = true,
	className,
	style,
	...props
}: EffortFaceProps) {
	const reduceMotion = useReduceMotion();
	const live = isMotionValue(intensity) ? intensity : null;
	const goal = typeof intensity === "number" ? intensity : null;
	const own = useMotionValue(goal ?? 0);
	const source = live ?? own;
	const mix = useTransform(
		() => color ?? sampleColor(MOOD_COLORS, source.get()),
	);

	useEffect(() => {
		if (goal === null || own.get() === goal) return;
		if (reduceMotion) {
			own.jump(goal);
			return;
		}
		const controls = animate(own, goal, stopSpring);
		return () => controls.stop();
	}, [goal, own, reduceMotion]);

	return (
		<motion.span
			aria-hidden
			data-slot="effort-face"
			{...(props as ComponentProps<typeof motion.span>)}
			style={{ ...style, "--effort-color": mix } as never}
			className={cn("inline-block aspect-[120/112] w-10 shrink-0", className)}
		>
			<FaceArt intensity={source} blink={blink} />
		</motion.span>
	);
}

interface Drag {
	pointerId: number;
	originX: number;
	originY: number;
	/** Where in the stops the pointer holds the character, before magnetism. */
	startAt: number;
	startIndex: number;
	/** Pressed the character itself, not the track. */
	onFace: boolean;
	active: boolean;
}

export function EffortPicker<Value extends string = DefaultEffort>({
	label = "Effort",
	levels = defaultEffortLevels as readonly EffortLevel<never>[],
	value: valueProp,
	defaultValue,
	onValueChange,
	onValueCommit,
	glyph,
	hideLabels = false,
	size = "md",
	blink = true,
	sound = true,
	haptics = true,
	disabled = false,
	name,
	className,
	...props
}: EffortPickerProps<Value>) {
	const count = levels.length;
	const last = Math.max(count - 1, 0);
	const [internalValue, setInternalValue] = useState<Value | undefined>(
		defaultValue ?? levels[0]?.value,
	);
	const value = valueProp ?? internalValue;
	const selected = levels.findIndex((level) => level.value === value);
	const index = Math.max(selected, 0);
	const [held, setHeld] = useState(false);
	const [keyboard, setKeyboard] = useState(false);

	const reduceMotion = useReduceMotion();
	const { trigger: haptic } = useWebHaptics();
	const { click: playClick, pop: playPop } = useTiks({
		// Sound stays on under reduced motion; only movement is reduced.
		respectReducedMotion: false,
	});

	const id = useId();
	const trackRef = useRef<HTMLDivElement>(null);
	const faceRef = useRef<HTMLDivElement>(null);
	const radiosRef = useRef<(HTMLInputElement | null)[]>([]);
	const dragRef = useRef<Drag | null>(null);
	const moveRef = useRef<AnimationPlaybackControls | null>(null);
	/** Selected level, ahead of the next render. -1 when `value` matches none. */
	const indexRef = useRef(selected);

	/** Where the character belongs, in stops, and how far it still is from there. */
	const target = useMotionValue(index);
	const lag = useMotionValue(0);
	const press = useMotionValue(0);
	const shiver = useMotionValue(0);
	const position = useTransform(() => target.get() + lag.get());
	const intensity = useTransform(() =>
		last > 0 ? clamp(position.get() / last, 0, 1) : 0,
	);

	// Percentages all the way, so the server's HTML is right and resizes are free.
	const percent = (at: number) => ((at + 0.5) / Math.max(count, 1)) * 100;
	const carriage = useTransform(
		position,
		(at) => `translateX(calc(${percent(at).toFixed(3)}% * var(--effort-dir)))`,
	);
	const fillClip = useTransform(
		position,
		(at) =>
			`inset(0 calc(${(100 - percent(at)).toFixed(3)}% - 4px) 0 0 round 99px)`,
	);
	const colors = levels.map(
		(level, at) =>
			level.color ?? sampleColor(MOOD_COLORS, last > 0 ? at / last : 0),
	);
	const color = useTransform(intensity, (at) => sampleColor(colors, at));

	// Speed on screen, so right to left leans the right way too.
	const speed = useVelocity(position);
	const facing = useRef(1);
	const lean = useSpring(
		useTransform(speed, (stops) =>
			reduceMotion ? 0 : clamp((stops * facing.current) / 9, -1, 1),
		),
		{ stiffness: 420, damping: 24 },
	);
	const stance = useTransform(() => {
		const squash = press.get() * 0.08;
		return `rotate(${shiver.get().toFixed(2)}deg) skewX(${(lean.get() * 13).toFixed(2)}deg) scale(${(1 + squash * 0.7).toFixed(4)}, ${(1 - squash).toFixed(4)})`;
	});

	/** Moves the character to a stop, starting from wherever it is on screen. */
	const moveTo = useCallback(
		(
			next: number,
			spring: typeof stopSpring | typeof catchSpring,
			velocity = 0,
		) => {
			const from = position.get();
			moveRef.current?.stop();
			target.jump(next);
			if (reduceMotion) {
				lag.jump(0);
				return;
			}
			lag.jump(from - next);
			moveRef.current = animate(lag, 0, { ...spring, velocity });
		},
		[lag, position, reduceMotion, target],
	);

	useEffect(() => {
		indexRef.current = selected;
	});

	// At rest the character stands on the selected level. A drag moves it by itself.
	useEffect(() => {
		if (held || target.get() === index) return;
		moveTo(index, stopSpring, clamp(position.getVelocity(), -14, 14));
	}, [held, index, moveTo, position, target]);

	useEffect(() => {
		if (reduceMotion) press.jump(0);
		else animate(press, held ? 1 : 0, pressSpring);
	}, [held, press, reduceMotion]);

	useEffect(() => () => moveRef.current?.stop(), []);

	const changeTo = (next: number) => {
		const level = levels[next];
		if (!level || next === indexRef.current) return;
		indexRef.current = next;
		setInternalValue(level.value);
		onValueChange?.(level.value);
		const top = next === last;
		if (sound) {
			if (top) playPop();
			else playClick();
		}
		if (haptics) void haptic(top ? "rigid" : "selection");
		// The top level is a lot to hold in.
		if (top && !reduceMotion) {
			animate(shiver, [0, -5, 4.5, -4, 3, -2, 0], { duration: 0.46 });
		}
	};

	const commit = (next: number) => {
		const level = levels[next];
		if (level) onValueCommit?.(level.value);
	};

	/** A tap, a key or a screen reader: change and commit at once. */
	const pick = (next: number) => {
		// From what is shown: the parent may have turned the last change down.
		indexRef.current = selected;
		if (next === selected) return;
		changeTo(next);
		commit(next);
	};

	/** Focus stays on the selected radio, so the arrow keys carry on from there. */
	const focusLevel = (at: number) =>
		radiosRef.current[at]?.focus({ preventScroll: true });

	const isDisabled = () =>
		radiosRef.current.some((radio) => radio?.matches(":disabled"));

	/** The pointer's place among the stops: 0 is the middle of the first one. */
	const stopAt = (clientX: number) => {
		const track = trackRef.current;
		if (!track) return 0;
		const rect = track.getBoundingClientRect();
		const fraction = (clientX - rect.left) / (rect.width || 1);
		return (facing.current < 0 ? 1 - fraction : fraction) * count - 0.5;
	};

	const follow = (drag: Drag, clientX: number, first: boolean) => {
		const raw = drag.startAt + stopAt(clientX) - stopAt(drag.originX);
		const inside = clamp(raw, 0, last);
		const next = magnetize(inside) + (reduceMotion ? 0 : give(raw - inside));
		if (first) moveTo(next, catchSpring);
		else target.set(next);
		const current = indexRef.current;
		if (current < 0 || Math.abs(inside - current) > 0.5 + STICKY)
			changeTo(Math.round(inside));
	};

	const startDrag = (drag: Drag, element: HTMLElement) => {
		drag.active = true;
		element.setPointerCapture(drag.pointerId);
		setHeld(true);
	};

	const endDrag = (drag: Drag, cancelled: boolean) => {
		setHeld(false);
		if (!drag.active) {
			dragRef.current = null;
			return;
		}
		if (cancelled) changeTo(drag.startIndex);
		// Still on record here, so moving focus doesn't draw the keyboard ring.
		focusLevel(indexRef.current);
		dragRef.current = null;
		if (cancelled) return;
		if (indexRef.current !== drag.startIndex) commit(indexRef.current);
	};

	const handlePointerDown = (event: PointerEvent<HTMLDivElement>) => {
		if (event.button !== 0 || dragRef.current || isDisabled()) return;
		// Keeps the page from selecting text or moving focus off the radios.
		event.preventDefault();
		const element = event.currentTarget;
		facing.current = getComputedStyle(element).direction === "rtl" ? -1 : 1;
		const touch = event.pointerType === "touch";
		// Ask the element, not its rect: a touch drag may only start where
		// `touch-none` applies, or the browser takes the swipe away.
		const onFace = faceRef.current?.contains(event.target as Node) ?? false;
		indexRef.current = selected;
		const drag: Drag = {
			pointerId: event.pointerId,
			originX: event.clientX,
			originY: event.clientY,
			startAt: onFace ? unmagnetize(position.get()) : stopAt(event.clientX),
			startIndex: selected,
			onFace,
			active: false,
		};
		dragRef.current = drag;
		setKeyboard(false);
		focusLevel(index);
		if (onFace) {
			// Caught mid-flight, it stays in the hand.
			const at = position.get();
			moveRef.current?.stop();
			target.jump(at);
			lag.jump(0);
			startDrag(drag, element);
		} else if (!touch) {
			startDrag(drag, element);
			follow(drag, event.clientX, true);
		}
	};

	const handlePointerMove = (event: PointerEvent<HTMLDivElement>) => {
		const drag = dragRef.current;
		if (!drag || drag.pointerId !== event.pointerId) return;
		if (isDisabled()) {
			endDrag(drag, true);
			return;
		}
		const dx = Math.abs(event.clientX - drag.originX);
		const dy = Math.abs(event.clientY - drag.originY);
		if (!drag.active) {
			if (Math.max(dx, dy) < TOUCH_SLOP_PX) return;
			// A swipe that isn't clearly sideways belongs to the page.
			if (dx < dy * 1.5) {
				dragRef.current = null;
				return;
			}
			startDrag(drag, event.currentTarget);
			follow(drag, event.clientX, true);
			return;
		}
		if (drag.onFace && dx < MOUSE_SLOP_PX && target.get() === index) return;
		follow(drag, event.clientX, false);
	};

	const handlePointerUp = (event: PointerEvent<HTMLDivElement>) => {
		const drag = dragRef.current;
		if (!drag || drag.pointerId !== event.pointerId) return;
		if (isDisabled()) {
			endDrag(drag, true);
			return;
		}
		if (drag.active) {
			endDrag(drag, false);
			return;
		}
		const next = clamp(Math.round(stopAt(event.clientX)), 0, last);
		pick(next);
		focusLevel(next);
		dragRef.current = null;
	};

	const handlePointerCancel = (event: PointerEvent<HTMLDivElement>) => {
		const drag = dragRef.current;
		if (drag?.pointerId === event.pointerId) endDrag(drag, true);
	};

	const cancelRef = useRef(() => {});
	useEffect(() => {
		cancelRef.current = () => {
			if (dragRef.current) endDrag(dragRef.current, true);
		};
	});
	useEffect(() => {
		if (!held) return;
		const onEscape = (event: globalThis.KeyboardEvent) => {
			if (event.key !== "Escape") return;
			event.preventDefault();
			event.stopPropagation();
			cancelRef.current();
		};
		window.addEventListener("keydown", onEscape, true);
		return () => window.removeEventListener("keydown", onEscape, true);
	}, [held]);

	const handleKeyDown = (event: KeyboardEvent<HTMLInputElement>) => {
		setKeyboard(true);
		if (event.altKey || event.ctrlKey || event.metaKey) return;
		const rtl = getComputedStyle(event.currentTarget).direction === "rtl";
		facing.current = rtl ? -1 : 1;
		const current = index;
		const steps: Record<string, number> = {
			ArrowRight: current + facing.current,
			ArrowLeft: current - facing.current,
			ArrowUp: current + 1,
			ArrowDown: current - 1,
			PageUp: current + 1,
			PageDown: current - 1,
			Home: 0,
			End: last,
		};
		const wanted = steps[event.key];
		if (wanted === undefined) return;
		// Native radios wrap from the top level to the bottom one. Effort doesn't.
		event.preventDefault();
		if (dragRef.current) return;
		const next = clamp(wanted, 0, last);
		if (next !== wanted) {
			if (!reduceMotion && !event.repeat) {
				moveTo(current, stopSpring, Math.sign(wanted - next) * BUMP_VELOCITY);
			}
			return;
		}
		focusLevel(next);
		pick(next);
	};

	// A native form reset changes the radios without telling React.
	const resetRef = useRef(() => {});
	useEffect(() => {
		resetRef.current = () => {
			const initial = defaultValue ?? levels[0]?.value;
			const next = valueProp ?? initial;
			if (valueProp === undefined && initial !== value) {
				setInternalValue(initial);
				if (initial !== undefined) onValueChange?.(initial);
			}
			for (const radio of radiosRef.current) {
				if (radio) radio.checked = radio.value === next;
			}
		};
	});
	useEffect(() => {
		const form = name ? radiosRef.current[0]?.form : null;
		if (!form) return;
		let timer = 0;
		const onReset = () => {
			timer = window.setTimeout(() => resetRef.current(), 0);
		};
		form.addEventListener("reset", onReset);
		return () => {
			window.clearTimeout(timer);
			form.removeEventListener("reset", onReset);
		};
	}, [name]);

	const columns = { gridTemplateColumns: `repeat(${count}, minmax(0, 1fr))` };
	const described = levels.some((level) => level.description);

	return (
		<div
			aria-label={label}
			{...props}
			role="radiogroup"
			data-slot="effort-picker"
			data-level={value}
			data-held={held || undefined}
			className={cn(
				"group/effort w-full min-w-40 select-none [--effort-dir:1] has-[input:disabled]:opacity-50 rtl:[--effort-dir:-1]",
				sizes[size],
				className,
			)}
		>
			<div
				ref={trackRef}
				data-slot="effort-picker-track"
				onPointerDown={handlePointerDown}
				onPointerMove={handlePointerMove}
				onPointerUp={handlePointerUp}
				onPointerCancel={handlePointerCancel}
				onLostPointerCapture={(event) => {
					// Touch first captures the child that was pressed; losing that one is normal.
					if (event.target === event.currentTarget) handlePointerCancel(event);
				}}
				className="relative cursor-pointer touch-pan-y pt-[calc(var(--effort-size)+0.25rem)] [-webkit-tap-highlight-color:transparent] [-webkit-touch-callout:none] has-[input:disabled]:cursor-not-allowed"
			>
				<div className="relative h-1.5 rtl:-scale-x-100">
					<div className="absolute inset-0 rounded-full bg-foreground/12" />
					<motion.div
						data-slot="effort-picker-fill"
						style={{ clipPath: fillClip, backgroundColor: color }}
						className="absolute inset-0 forced-colors:bg-[Highlight]!"
					/>
					<div className="absolute inset-0 grid" style={columns}>
						{levels.map((level) => (
							<span
								key={level.value}
								className="size-1 place-self-center rounded-full bg-foreground/35"
							/>
						))}
					</div>
				</div>

				<div className="grid" style={columns}>
					{levels.map((level, at) => (
						<label
							key={level.value}
							data-slot="effort-picker-level"
							data-selected={at === selected || undefined}
							className={cn(
								"pointer-events-none px-0.5 pt-2 text-center font-medium text-muted-foreground transition-colors duration-150 data-selected:text-foreground",
								hideLabels && "h-2 overflow-hidden pt-0",
							)}
						>
							{/* Lies over its own stop, so touch screen readers find it there. */}
							<input
								ref={(node) => {
									radiosRef.current[at] = node;
								}}
								type="radio"
								// Without a name of your own, nothing is added to the form.
								name={name ?? id}
								form={name ? undefined : ""}
								value={level.value}
								checked={at === selected}
								disabled={disabled}
								aria-describedby={
									level.description && at === selected
										? `${id}-description`
										: undefined
								}
								onChange={() => pick(at)}
								onKeyDown={handleKeyDown}
								onFocus={(event) => {
									if (!dragRef.current)
										setKeyboard(event.currentTarget.matches(":focus-visible"));
								}}
								onBlur={() => setKeyboard(false)}
								style={{
									width: `${100 / count}%`,
									insetInlineStart: `${(at * 100) / count}%`,
								}}
								className="absolute inset-y-0 m-0 appearance-none opacity-0"
							/>
							<span className={cn(hideLabels && "sr-only")}>{level.label}</span>
						</label>
					))}
				</div>

				<motion.div
					style={{ transform: carriage, "--effort-color": color } as never}
					className="pointer-events-none absolute inset-x-0 top-1 h-(--effort-size)"
				>
					<div
						ref={faceRef}
						data-slot="effort-picker-face"
						data-focus={keyboard || undefined}
						className="pointer-events-auto absolute inset-y-0 start-0 aspect-[120/112] -translate-x-1/2 cursor-grab touch-none rounded-xl outline-ring outline-offset-4 group-has-[input:disabled]/effort:cursor-not-allowed data-focus:outline-2 data-focus:outline-solid group-data-held/effort:cursor-grabbing rtl:translate-x-1/2"
					>
						<motion.div
							style={{ transform: stance }}
							className="size-full origin-bottom"
						>
							{glyph ? (
								glyph(intensity)
							) : (
								<FaceArt intensity={intensity} turn={lean} blink={blink} />
							)}
						</motion.div>
					</div>
				</motion.div>
			</div>

			{described ? (
				<div className="mt-2 grid text-center text-muted-foreground text-sm">
					{/* Stacked, so the tallest one sets the height and nothing jumps. */}
					{levels.map((level, at) => (
						<p
							key={level.value}
							id={at === selected ? `${id}-description` : undefined}
							data-slot="effort-picker-description"
							aria-hidden={at !== selected || undefined}
							className={cn(
								"col-start-1 row-start-1 text-pretty transition-opacity",
								at === selected
									? "opacity-100 duration-200"
									: "opacity-0 duration-75",
							)}
						>
							{level.description}
						</p>
					))}
				</div>
			) : null}
		</div>
	);
}

export default EffortPicker;
