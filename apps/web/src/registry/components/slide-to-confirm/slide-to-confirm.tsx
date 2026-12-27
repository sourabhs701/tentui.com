"use client";

import { useTiks } from "@rexa-developer/tiks/react";
import { ArrowRightIcon } from "lucide-react";
import {
	AnimatePresence,
	type AnimationPlaybackControls,
	animate,
	motion,
	useInView,
	useMotionValue,
	useReducedMotion,
	useReducedMotionConfig,
	useTransform,
} from "motion/react";
import {
	type ComponentProps,
	type KeyboardEvent,
	type MouseEvent,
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
 * Sends the knob home. The overshoot becomes a small bounce off the track's wall.
 * Set by stiffness, because Motion drops the release speed on timed springs.
 */
const homeSpring = { type: "spring", stiffness: 190, damping: 18 } as const;
/** Pulls the knob into the end, and lets it back out. No bounce: a hand is on it. */
const detentSpring = {
	type: "spring",
	visualDuration: 0.16,
	bounce: 0,
} as const;
/** Folds the track around the knob while the work runs, and opens it again. */
const foldSpring = {
	type: "spring",
	visualDuration: 0.42,
	bounce: 0.16,
} as const;
const labelTransition = { type: "spring", duration: 0.3, bounce: 0 } as const;

/** How much of the pull is lost at the start of the track; it is all given back by the end. */
const RESISTANCE = 0.4;
/** How far the pointer must come back before the end lets go of the knob. */
const DISARM_GAP = 0.08;
/** Travel, in px, before a press counts as a drag. */
const DRAG_SLOP_PX = 4;
/** The most the track gives when it is pulled past an end, in px. */
const GIVE_PX = 10;
/** The most speed a release hands to the knob, in track lengths per second. */
const MAX_VELOCITY = 5;
/** Speed of the hop that answers a tap, in track lengths per second. */
const HOP_VELOCITY = 2.4;
/** A second key press sooner than this is a double press, not an answer. */
const ARM_GUARD_MS = 300;

const sizes = {
	sm: "text-sm [--slide-knob:2.25rem]",
	md: "text-base [--slide-knob:3rem]",
	lg: "text-lg [--slide-knob:3.5rem]",
} as const;

const variants = {
	default: "bg-primary text-primary-foreground",
	success: "bg-emerald-700 text-white",
	destructive: "bg-red-600 text-white",
} as const;

/** The knob plus the 4px gap on both sides of it: the height of the track. */
const TRACK = "(var(--slide-knob) + 0.5rem)";

export type SlideToConfirmStatus = "idle" | "pending" | "confirmed";

export interface SlideToConfirmProps
	extends Omit<
		ComponentProps<"button">,
		"onClick" | "type" | "value" | "defaultValue" | "onError"
	> {
	/** Label on the track, and the button's accessible name. */
	children?: ReactNode;
	/**
	 * Runs when the knob is let go at the end. Return a promise to show progress
	 * until it settles; if it rejects, the knob slides back.
	 */
	onConfirm?: () => unknown;
	/** Receives what `onConfirm` threw or rejected with. */
	onError?: (error: unknown) => void;
	/** Controlled status. */
	status?: SlideToConfirmStatus;
	/** Initial status when uncontrolled. */
	defaultStatus?: SlideToConfirmStatus;
	/** Called when the status should change. */
	onStatusChange?: (status: SlideToConfirmStatus) => void;
	/** Ms to stay confirmed before sliding back. `false` stays confirmed. */
	resetDelay?: number | false;
	/** How far along the track, from 0 to 1, the end takes hold of the knob. */
	threshold?: number;
	/** Shown while the knob is held at the end. */
	releaseLabel?: ReactNode;
	/** Shown and announced after the first key press, which moves the knob to the end. */
	pressAgainLabel?: ReactNode;
	/** Announced while the promise runs. */
	pendingLabel?: ReactNode;
	/** Shown and announced once confirmed. */
	confirmedLabel?: ReactNode;
	/** Shown and announced after a failure, until the next try. */
	errorLabel?: ReactNode;
	/** Describes the gesture to assistive technology. */
	instructions?: string;
	/** Icon on the knob. */
	icon?: ReactNode;
	/** Icon on the knob once confirmed. Defaults to a checkmark that draws itself. */
	confirmedIcon?: ReactNode;
	/** Color of the trail behind the knob. */
	variant?: keyof typeof variants;
	size?: keyof typeof sizes;
	/** Sweep a highlight across the label while it waits. */
	shimmer?: boolean;
	/** Play sounds at the end of the track and on the result. */
	sound?: boolean;
	/** Trigger haptics on supported devices. */
	haptics?: boolean;
	/** Class name for the trail, e.g. to change its color. */
	fillClassName?: string;
	/** Class name for the knob. */
	knobClassName?: string;
}

function clamp(value: number, min: number, max: number) {
	return Math.min(Math.max(value, min), max);
}

/** Pointer travel to knob travel, both 0 to 1: heavy at first, then it gives. */
function weigh(pull: number) {
	return pull * (1 - RESISTANCE) + pull * pull * RESISTANCE;
}

/** The pull that puts the knob at `position`, for grabbing it mid-flight. */
function unweigh(position: number) {
	const b = 1 - RESISTANCE;
	return (Math.sqrt(b * b + 4 * RESISTANCE * position) - b) / (2 * RESISTANCE);
}

/** Turns a spring's overshoot into a bounce, since the knob can't leave the track. */
function bounceOffWalls(value: number) {
	const folded = value < 0 ? -value : value > 1 ? 2 - value : value;
	return clamp(folded, 0, 1);
}

/** Rubber band: approaches `GIVE_PX` however far the pointer goes. */
function give(px: number) {
	return Math.sign(px) * GIVE_PX * (1 - 1 / (Math.abs(px) / 70 + 1));
}

function isPromise(value: unknown): value is PromiseLike<unknown> {
	return typeof (value as PromiseLike<unknown> | null)?.then === "function";
}

/** Screen readers press with a zero-size pointer, or a 1px mouse with no pressure. */
function isVirtualPointer(event: PointerEvent) {
	return (
		(event.width === 0 && event.height === 0) ||
		(event.width === 1 &&
			event.height === 1 &&
			event.pressure === 0 &&
			event.buttons === 0)
	);
}

function Spinner() {
	return (
		<motion.svg
			viewBox="0 0 24 24"
			fill="none"
			stroke="currentColor"
			strokeWidth={2.5}
			strokeLinecap="round"
			aria-hidden="true"
			animate={{ rotate: 360 }}
			transition={{
				duration: 0.8,
				ease: "linear",
				repeat: Number.POSITIVE_INFINITY,
			}}
		>
			<circle cx="12" cy="12" r="8.5" strokeOpacity={0.18} />
			<path d="M12 3.5a8.5 8.5 0 0 1 8.5 8.5" />
		</motion.svg>
	);
}

function Check() {
	return (
		<svg
			viewBox="0 0 24 24"
			fill="none"
			stroke="currentColor"
			strokeWidth={2.75}
			strokeLinecap="round"
			strokeLinejoin="round"
			aria-hidden="true"
		>
			<motion.path
				d="M5 12.5l4.5 4.5L19 7.5"
				initial={{ pathLength: 0 }}
				animate={{ pathLength: 1 }}
				transition={{ duration: 0.32, ease: [0.23, 1, 0.32, 1] }}
			/>
		</svg>
	);
}

interface Drag {
	pointerId: number;
	originX: number;
	originY: number;
	/** The pull the knob already had when it was grabbed. */
	startPull: number;
	/** The press landed on the knob or its margin, so it can be dragged. */
	onKnob: boolean;
	moved: boolean;
	armed: boolean;
}

export function SlideToConfirm({
	children = "Slide to confirm",
	onConfirm,
	onError,
	status: statusProp,
	defaultStatus = "idle",
	onStatusChange,
	resetDelay = false,
	threshold = 0.85,
	releaseLabel = "Release to confirm",
	pressAgainLabel = "Press again to confirm",
	pendingLabel = "Confirming",
	confirmedLabel = "Confirmed",
	errorLabel = "Failed. Try again",
	instructions = "Slide to the end and let go, or press twice.",
	icon = <ArrowRightIcon className="rtl:-scale-x-100" />,
	confirmedIcon = <Check />,
	variant = "default",
	size = "md",
	shimmer = true,
	sound = true,
	haptics = true,
	disabled = false,
	fillClassName,
	knobClassName,
	className,
	onPointerDown,
	onPointerMove,
	onPointerUp,
	onPointerCancel,
	onLostPointerCapture,
	onKeyDown,
	onBlur,
	onContextMenu,
	...props
}: SlideToConfirmProps) {
	const [internalStatus, setInternalStatus] = useState(defaultStatus);
	const status = statusProp ?? internalStatus;
	const [held, setHeld] = useState(false);
	/** What brought the knob to the end: it waits there for a release or another press. */
	const [armedBy, setArmedBy] = useState<"pointer" | "press" | null>(null);
	const [failed, setFailed] = useState(false);
	const available = status === "idle" && !disabled;
	const armAt = clamp(threshold, 0.3, 0.98);

	const systemReducedMotion = useReducedMotion();
	const configReducedMotion = useReducedMotionConfig();
	const reducedMotion = Boolean(systemReducedMotion || configReducedMotion);
	const { trigger: haptic } = useWebHaptics();
	const tiks = useTiks({
		// Sound stays on under reduced motion; only movement is reduced.
		respectReducedMotion: false,
	});

	const descriptionId = useId();
	const boundsRef = useRef<HTMLSpanElement>(null);
	const knobRef = useRef<HTMLSpanElement>(null);
	const dragRef = useRef<Drag | null>(null);
	const moveRef = useRef<AnimationPlaybackControls | null>(null);
	const releaseVelocityRef = useRef(0);
	const virtualPressRef = useRef(false);
	const armedAtRef = useRef(0);
	/** Goes up when a running confirm no longer counts: reset, or unmounted. */
	const runRef = useRef(0);
	const onStatusChangeRef = useRef(onStatusChange);

	/** Where the knob belongs, 0 to 1, and how far it still is from there. */
	const target = useMotionValue(defaultPosition(status));
	const lag = useMotionValue(0);
	const pull = useMotionValue(0);
	const fold = useMotionValue(status === "pending" ? 1 : 0);
	const shine = useMotionValue(0);
	const position = useTransform(() => bounceOffWalls(target.get() + lag.get()));

	// Percentages all the way, so the server's HTML is right and resizes are free.
	const inset = useTransform(
		fold,
		(amount) =>
			`calc((50% - ${TRACK} / 2) * ${Math.max(amount, 0).toFixed(4)})`,
	);
	const lean = useTransform(
		pull,
		(px) => `translateX(calc(${px.toFixed(2)}px * var(--slide-dir)))`,
	);
	const carriage = useTransform(
		position,
		(at) => `translateX(calc(${(at * 100).toFixed(3)}% * var(--slide-dir)))`,
	);
	const trailClip = useTransform(
		position,
		(at) =>
			`inset(0 calc((100% - ${TRACK}) * ${(1 - at).toFixed(5)}) 0 0 round 999px)`,
	);
	const trailOpacity = useTransform(position, [0, 0.14], [0, 1]);
	const labelOpacity = useTransform(position, [0, 0.6], [1, 0]);
	// The label is nudged along, as if the knob were pushing it.
	const labelShift = useTransform(
		position,
		(at) => `translateX(calc(${(at * 20).toFixed(2)}px * var(--slide-dir)))`,
	);
	const shinePosition = useTransform(
		shine,
		(at) => `${((1 - at) * 100).toFixed(2)}% 0`,
	);
	const resultOpacity = useTransform(fold, [0, 0.35], [1, 0]);

	const cue = (kind: "arm" | "disarm" | "success" | "error") => {
		if (sound) {
			if (kind === "success") tiks.success();
			else if (kind === "error") tiks.error();
			else tiks.toggle(kind === "arm");
		}
		if (haptics) {
			void haptic(
				kind === "arm" ? "rigid" : kind === "disarm" ? "light" : kind,
			);
		}
	};

	/** Moves the knob to `next`, starting from wherever it is on screen. */
	const moveTo = useCallback(
		(
			next: number,
			spring: typeof homeSpring | typeof detentSpring,
			velocity = 0,
		) => {
			const from = position.get();
			moveRef.current?.stop();
			target.jump(next);
			if (reducedMotion) {
				lag.jump(0);
				return;
			}
			lag.jump(from - next);
			moveRef.current = animate(lag, 0, { ...spring, velocity });
		},
		[lag, position, reducedMotion, target],
	);

	const changeStatus = (next: SlideToConfirmStatus) => {
		setInternalStatus(next);
		onStatusChangeRef.current?.(next);
	};

	const confirm = () => {
		runRef.current += 1;
		const run = runRef.current;
		const succeed = () => {
			changeStatus("confirmed");
			cue("success");
		};
		const fail = (error: unknown) => {
			changeStatus("idle");
			setFailed(true);
			cue("error");
			if (onError) onError(error);
			else reportError(error);
		};
		try {
			const result = onConfirm?.();
			if (!isPromise(result)) {
				succeed();
				return;
			}
			changeStatus("pending");
			result.then(
				() => {
					if (run === runRef.current) succeed();
				},
				(error: unknown) => {
					if (run === runRef.current) fail(error);
				},
			);
		} catch (error) {
			fail(error);
		}
	};

	/** Keys and screen readers can't slide: the first press moves the knob, the second confirms. */
	const press = () => {
		if (!available || dragRef.current) return;
		if (armedBy !== "press") {
			armedAtRef.current = performance.now();
			setFailed(false);
			setArmedBy("press");
			cue("arm");
			return;
		}
		if (performance.now() - armedAtRef.current < ARM_GUARD_MS) return;
		setArmedBy(null);
		confirm();
	};

	useEffect(() => {
		onStatusChangeRef.current = onStatusChange;
	});

	// At rest the knob follows the state. A drag moves it by itself.
	useEffect(() => {
		if (held) return;
		const next = status === "idle" && !armedBy ? 0 : 1;
		if (target.get() !== next) {
			moveTo(
				next,
				next === 0 ? homeSpring : detentSpring,
				releaseVelocityRef.current,
			);
		}
		releaseVelocityRef.current = 0;
		if (reducedMotion) pull.jump(0);
		else if (pull.get() !== 0) animate(pull, 0, homeSpring);
	}, [held, status, armedBy, moveTo, pull, reducedMotion, target]);

	useEffect(() => {
		// Reduced motion keeps the track open and shows the pending label instead.
		const next = status === "pending" && !reducedMotion ? 1 : 0;
		if (reducedMotion) {
			fold.jump(next);
			return;
		}
		if (fold.get() === next) return;
		const controls = animate(fold, next, foldSpring);
		return () => controls.stop();
	}, [status, reducedMotion, fold]);

	// The parent can take over at any time: let go of the knob.
	useEffect(() => {
		if (available) return;
		dragRef.current = null;
		setHeld(false);
		setArmedBy(null);
	}, [available]);

	useEffect(() => {
		if (status === "idle") runRef.current += 1;
		else setFailed(false);
	}, [status]);

	useEffect(
		() => () => {
			runRef.current += 1;
			moveRef.current?.stop();
		},
		[],
	);

	useEffect(() => {
		if (status !== "confirmed" || resetDelay === false) return;
		const timer = window.setTimeout(() => {
			setInternalStatus("idle");
			onStatusChangeRef.current?.("idle");
		}, resetDelay);
		return () => window.clearTimeout(timer);
	}, [status, resetDelay]);

	const inView = useInView(boundsRef);
	const shining =
		shimmer && available && !held && !armedBy && !failed && inView;
	useEffect(() => {
		if (!shining || reducedMotion) return;
		const controls = animate(shine, [0, 1], {
			duration: 1.9,
			ease: "linear",
			repeat: Number.POSITIVE_INFINITY,
			repeatDelay: 1.3,
		});
		return () => {
			controls.stop();
			shine.jump(0);
		};
	}, [shining, reducedMotion, shine]);

	const release = (cancelled: boolean) => {
		const drag = dragRef.current;
		dragRef.current = null;
		if (!drag) return;
		releaseVelocityRef.current = drag.armed
			? 0
			: clamp(position.getVelocity(), -MAX_VELOCITY, MAX_VELOCITY);
		setHeld(false);
		setArmedBy(null);
		if (cancelled) return;
		if (drag.armed) {
			confirm();
		} else if (!drag.moved && !reducedMotion) {
			// A tap can't confirm, so the knob hops to show where it wants to go.
			releaseVelocityRef.current = 0;
			moveTo(0, homeSpring, HOP_VELOCITY);
		}
	};

	const releaseRef = useRef(release);
	useEffect(() => {
		releaseRef.current = release;
	});
	// Safari doesn't focus a pressed button, so Escape is heard on the window.
	useEffect(() => {
		if (!held) return;
		const onEscape = (event: globalThis.KeyboardEvent) => {
			if (event.key !== "Escape") return;
			event.preventDefault();
			event.stopPropagation();
			releaseRef.current(true);
		};
		window.addEventListener("keydown", onEscape, true);
		return () => window.removeEventListener("keydown", onEscape, true);
	}, [held]);

	// A disabled fieldset turns the button off without changing any prop.
	const engaged = held || armedBy !== null;
	useEffect(() => {
		const button = boundsRef.current?.closest("button");
		if (!engaged || !button) return;
		const observer = new MutationObserver(() => {
			if (!button.matches(":disabled")) return;
			releaseRef.current(true);
			setArmedBy(null);
		});
		let fieldset = button.closest("fieldset");
		while (fieldset) {
			observer.observe(fieldset, { attributeFilter: ["disabled"] });
			fieldset = fieldset.parentElement?.closest("fieldset") ?? null;
		}
		return () => observer.disconnect();
	}, [engaged]);

	const handlePointerDown = (event: PointerEvent<HTMLButtonElement>) => {
		onPointerDown?.(event);
		virtualPressRef.current = isVirtualPointer(event);
		if (
			event.defaultPrevented ||
			virtualPressRef.current ||
			!available ||
			event.currentTarget.matches(":disabled") ||
			event.button !== 0 ||
			dragRef.current
		)
			return;
		// Ask the element, not its rect: a drag may only start where `touch-none` applies,
		// or the browser takes the swipe away.
		const onKnob = knobRef.current?.contains(event.target as Node) ?? false;
		// Off the knob too, so a release outside the button is still heard.
		event.currentTarget.setPointerCapture(event.pointerId);
		const at = position.get();
		dragRef.current = {
			pointerId: event.pointerId,
			originX: event.clientX,
			originY: event.clientY,
			startPull: unweigh(at),
			onKnob,
			moved: false,
			armed: false,
		};
		setFailed(false);
		setArmedBy(null);
		if (!onKnob) return;
		moveRef.current?.stop();
		target.jump(at);
		lag.jump(0);
		setHeld(true);
	};

	const handlePointerMove = (event: PointerEvent<HTMLButtonElement>) => {
		onPointerMove?.(event);
		const drag = dragRef.current;
		if (!drag || drag.pointerId !== event.pointerId) return;
		const dx = event.clientX - drag.originX;
		if (Math.hypot(dx, event.clientY - drag.originY) >= DRAG_SLOP_PX)
			drag.moved = true;
		if (!drag.onKnob || !drag.moved) return;

		const button = event.currentTarget;
		// Local px, so CSS zoom and transforms around the button don't matter.
		const ratio =
			button.getBoundingClientRect().width / button.offsetWidth || 1;
		const travel = Math.max(1, button.offsetWidth - button.offsetHeight);
		const forward = getComputedStyle(button).direction === "rtl" ? -1 : 1;
		const raw = drag.startPull + (dx * forward) / ratio / travel;
		const next = weigh(clamp(raw, 0, 1));
		pull.set(reducedMotion ? 0 : give((raw - clamp(raw, 0, 1)) * travel));

		const armed = raw >= armAt - (drag.armed ? DISARM_GAP : 0);
		if (armed !== drag.armed) {
			drag.armed = armed;
			setArmedBy(armed ? "pointer" : null);
			cue(armed ? "arm" : "disarm");
			moveTo(armed ? 1 : next, detentSpring);
		} else if (!armed) {
			target.set(next);
		}
	};

	const handleKeyDown = (event: KeyboardEvent<HTMLButtonElement>) => {
		onKeyDown?.(event);
		// Holding Enter repeats the click, which must never confirm by itself.
		if (event.key === "Enter" && event.repeat) event.preventDefault();
		if (event.key === "Escape" && armedBy === "press") {
			event.preventDefault();
			event.stopPropagation();
			setArmedBy(null);
			cue("disarm");
		}
	};

	const handleClick = (event: MouseEvent<HTMLButtonElement>) => {
		// Real pointers slide. Keys, scripts and screen readers click with no detail.
		if (event.detail === 0 || virtualPressRef.current) press();
		virtualPressRef.current = false;
	};

	const result =
		status === "confirmed"
			? confirmedLabel
			: status === "pending"
				? pendingLabel
				: armedBy === "pointer"
					? releaseLabel
					: armedBy === "press"
						? pressAgainLabel
						: null;
	const resultKey = status === "idle" ? armedBy : status;
	const announcement = failed
		? errorLabel
		: armedBy === "pointer"
			? null
			: result;
	// Both rest on the same styles: the server can't know which one applies.
	const shown = { opacity: 1, scale: 1, filter: "blur(0px)" };
	const swap = {
		initial: { opacity: 0, scale: 0.9, filter: "blur(4px)" },
		animate: shown,
		exit: { opacity: 0, scale: 0.9, filter: "blur(4px)" },
		transition: labelTransition,
	};
	const fade = {
		initial: { ...shown, opacity: 0 },
		animate: shown,
		exit: { opacity: 0 },
		transition: { duration: 0.15 },
	};
	const swapProps = reducedMotion ? fade : swap;

	return (
		<>
			<button
				aria-describedby={descriptionId}
				{...props}
				type="button"
				data-slot="slide-to-confirm"
				data-status={status}
				data-held={held || undefined}
				data-armed={armedBy !== null || undefined}
				disabled={disabled}
				aria-disabled={status !== "idle" || undefined}
				aria-busy={status === "pending" || undefined}
				onPointerDown={handlePointerDown}
				onPointerMove={handlePointerMove}
				onPointerUp={(event) => {
					onPointerUp?.(event);
					if (dragRef.current?.pointerId === event.pointerId) release(false);
				}}
				onPointerCancel={(event) => {
					onPointerCancel?.(event);
					if (dragRef.current?.pointerId === event.pointerId) release(true);
				}}
				onLostPointerCapture={(event) => {
					onLostPointerCapture?.(event);
					if (dragRef.current?.pointerId === event.pointerId) release(true);
				}}
				onKeyDown={handleKeyDown}
				onBlur={(event) => {
					onBlur?.(event);
					if (armedBy === "press") setArmedBy(null);
				}}
				onContextMenu={(event) => {
					onContextMenu?.(event);
					if (dragRef.current) event.preventDefault();
				}}
				onClick={handleClick}
				className={cn(
					"group/slide relative block h-[calc(var(--slide-knob)+0.5rem)] w-full min-w-48 select-none font-medium outline-none [--slide-dir:1] [-webkit-tap-highlight-color:transparent] [-webkit-touch-callout:none] disabled:pointer-events-none disabled:opacity-50 rtl:[--slide-dir:-1]",
					sizes[size],
					className,
				)}
			>
				<span className="sr-only">
					{status === "confirmed" ? confirmedLabel : children}
				</span>
				<span
					ref={boundsRef}
					aria-hidden
					className="@container absolute inset-0"
				>
					<motion.span
						data-slot="slide-to-confirm-track"
						style={{ left: inset, right: inset, transform: lean }}
						className="absolute inset-y-0 overflow-hidden rounded-full bg-muted ring-1 ring-foreground/8 ring-inset group-focus-visible/slide:outline-2 group-focus-visible/slide:outline-ring group-focus-visible/slide:outline-solid group-focus-visible/slide:outline-offset-2"
					>
						{/* Labels keep the full width while the track folds, so they never reflow. */}
						<motion.span
							data-slot="slide-to-confirm-label"
							style={{ opacity: labelOpacity, transform: labelShift }}
							className="absolute inset-y-0 left-[calc(50%-50cqw)] flex w-[100cqw] items-center justify-center ps-[calc(var(--slide-knob)+0.75rem)] pe-5"
						>
							<AnimatePresence mode="popLayout" initial={false}>
								<motion.span
									key={failed ? "failed" : "idle"}
									{...swapProps}
									className="min-w-0"
								>
									{failed ? (
										<span className="block truncate text-red-700 dark:text-red-400">
											{errorLabel}
										</span>
									) : (
										<motion.span
											style={{ backgroundPosition: shinePosition }}
											className="block truncate bg-[length:300%_100%] bg-[linear-gradient(100deg,var(--slide-label)_42%,var(--slide-shine)_50%,var(--slide-label)_58%)] bg-clip-text text-transparent [--slide-label:color-mix(in_oklab,var(--foreground)_68%,transparent)] [--slide-shine:color-mix(in_oklab,var(--foreground)_22%,transparent)] forced-colors:text-[ButtonText] dark:[--slide-label:color-mix(in_oklab,var(--foreground)_62%,transparent)] dark:[--slide-shine:var(--foreground)]"
										>
											{children}
										</motion.span>
									)}
								</motion.span>
							</AnimatePresence>
						</motion.span>

						{/* Drawn left to right and mirrored, so right-to-left needs no measuring. */}
						<span className="absolute inset-0 rtl:-scale-x-100">
							<motion.span
								data-slot="slide-to-confirm-fill"
								style={{ clipPath: trailClip, opacity: trailOpacity }}
								className={cn(
									"absolute inset-0",
									variants[variant],
									fillClassName,
								)}
							/>
						</span>

						<motion.span
							data-slot="slide-to-confirm-result"
							style={{ opacity: resultOpacity }}
							className={cn(
								"absolute inset-y-0 left-[calc(50%-50cqw)] flex w-[100cqw] items-center justify-center ps-5 pe-[calc(var(--slide-knob)+0.75rem)]",
								variants[variant],
								fillClassName,
								"bg-transparent",
							)}
						>
							<AnimatePresence mode="popLayout" initial={false}>
								{resultKey ? (
									<motion.span
										key={resultKey}
										{...swapProps}
										className="min-w-0 truncate"
									>
										{result}
									</motion.span>
								) : null}
							</AnimatePresence>
						</motion.span>

						{/* As wide as the knob's travel, so 100% of itself is the whole way. */}
						<motion.span
							style={{ transform: carriage }}
							className="pointer-events-none absolute inset-y-1 start-1 w-[calc(100%-var(--slide-knob)-0.5rem)]"
						>
							{/* The margin around the knob is easier to grab with a thumb. */}
							<span
								ref={knobRef}
								className="pointer-events-auto absolute inset-y-0 start-0 w-(--slide-knob) cursor-grab touch-none before:absolute before:-inset-x-[20%] before:-inset-y-1 group-disabled/slide:pointer-events-none group-data-[status=confirmed]/slide:cursor-default group-data-[status=pending]/slide:cursor-default group-data-held/slide:cursor-grabbing"
							>
								<motion.span
									data-slot="slide-to-confirm-knob"
									initial={false}
									animate={{ scale: held && !reducedMotion ? 0.94 : 1 }}
									transition={{
										type: "spring",
										visualDuration: 0.18,
										bounce: 0.2,
									}}
									className={cn(
										"absolute inset-0 grid place-items-center rounded-full bg-white text-neutral-900 shadow-[0_1px_2px_rgb(0_0_0/0.16),0_2px_8px_rgb(0_0_0/0.12)] forced-colors:border [&_svg:not([class*='size-'])]:size-[42%] [&_svg]:shrink-0",
										knobClassName,
									)}
								>
									<AnimatePresence mode="popLayout" initial={false}>
										<motion.span
											key={status}
											{...swapProps}
											className="col-start-1 row-start-1 grid size-full place-items-center"
										>
											{status === "pending" ? (
												<Spinner />
											) : status === "confirmed" ? (
												confirmedIcon
											) : (
												icon
											)}
										</motion.span>
									</AnimatePresence>
								</motion.span>
							</span>
						</motion.span>
					</motion.span>
				</span>
			</button>
			<span id={descriptionId} className="sr-only">
				{instructions}
			</span>
			<span aria-live="polite" className="sr-only">
				{announcement}
			</span>
		</>
	);
}

function defaultPosition(status: SlideToConfirmStatus) {
	return status === "idle" ? 0 : 1;
}

export default SlideToConfirm;
