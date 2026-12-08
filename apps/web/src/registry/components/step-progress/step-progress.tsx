"use client";

import {
	type AnimationPlaybackControls,
	animate,
	type MotionValue,
	motion,
	useMotionValue,
	useMotionValueEvent,
	useReducedMotion,
	useTransform,
} from "motion/react";
import {
	type ComponentProps,
	type KeyboardEvent,
	useEffect,
	useRef,
	useState,
} from "react";
import { useWebHaptics } from "web-haptics/react";

import { cn } from "@/lib/utils";

/** Fill spring: settles in ~400 ms with well under a pixel of overshoot per step. */
const FILL_SPRING = { type: "spring", stiffness: 300, damping: 30 } as const;
/** The dot the fill lands on pops from 0.85 to 1 on a quick, lightly bouncy spring. */
const ARRIVE_SPRING = { type: "spring", stiffness: 520, damping: 24 } as const;
const CHECK_DRAW = { duration: 0.24, ease: [0.23, 1, 0.32, 1] } as const;
/** How close, in steps, the fill must be before a dot lights up. */
const REACH_EPSILON = 0.04;

export type StepProgressOrientation = "horizontal" | "vertical";

export type StepProgressStep =
	| string
	| {
			/** Visible step name, also used in announcements. */
			label: string;
			/** Optional secondary line under the label. */
			description?: string;
			/** Flags the step as errored without moving the progress. */
			error?: boolean;
	  };

type StepState = "complete" | "current" | "upcoming";

export interface StepProgressProps
	extends Omit<ComponentProps<"nav">, "children" | "onChange"> {
	/** Ordered steps, as labels or `{ label, description, error }` objects. */
	steps: StepProgressStep[];
	/**
	 * Controlled index of the current step. Pass `steps.length` to mark every
	 * step complete.
	 */
	step?: number;
	/** Initial step when uncontrolled. */
	defaultStep?: number;
	/** Called when a completed step is clicked. */
	onStepChange?: (step: number) => void;
	/** Lay the rail out in a row or a column. */
	orientation?: StepProgressOrientation;
	/** Let completed steps be clicked to go back to them. */
	interactive?: boolean;
	/** Fire a light haptic tick on supported devices when a step completes. */
	haptic?: boolean;
}

function toItem(step: StepProgressStep) {
	return typeof step === "string" ? { label: step } : step;
}

function clamp(value: number, min: number, max: number) {
	return Math.min(Math.max(value, min), max);
}

function announce(step: number, count: number, label?: string) {
	if (step >= count) return `All ${count} steps complete`;
	return `Step ${step + 1} of ${count}: ${label}`;
}

export function StepProgress({
	steps,
	step: stepProp,
	defaultStep = 0,
	onStepChange,
	orientation = "horizontal",
	interactive = true,
	haptic = false,
	className,
	"aria-label": ariaLabel = "Progress",
	...props
}: StepProgressProps) {
	const count = steps.length;
	const items = steps.map(toItem);
	const [internalStep, setInternalStep] = useState(defaultStep);
	const isControlled = stepProp !== undefined;
	const step = clamp(
		Math.round(isControlled ? stepProp : internalStep),
		0,
		count,
	);
	// With every step complete the fill rests on the last dot.
	const target = clamp(step, 0, Math.max(0, count - 1));

	const reducedMotion = useReducedMotion() ?? false;
	const progress = useMotionValue(target);
	const controlsRef = useRef<AnimationPlaybackControls | null>(null);
	const { trigger: fireHaptic } = useWebHaptics();
	const [announcement, setAnnouncement] = useState("");

	useEffect(() => {
		if (reducedMotion) {
			controlsRef.current?.stop();
			progress.jump(target);
			return;
		}
		// Animating a value that is already moving retargets it from where it
		// is, keeping its velocity, so rapid steps never restart from zero.
		controlsRef.current = animate(progress, target, FILL_SPRING);
	}, [progress, target, reducedMotion]);

	useEffect(() => () => controlsRef.current?.stop(), []);

	const latest = useRef({ items, haptic, fireHaptic });
	useEffect(() => {
		latest.current = { items, haptic, fireHaptic };
	});

	const previousStep = useRef(step);
	useEffect(() => {
		const previous = previousStep.current;
		if (previous === step) return;
		previousStep.current = step;
		const { items, haptic, fireHaptic } = latest.current;
		setAnnouncement(announce(step, items.length, items[step]?.label));
		if (haptic && step > previous) void fireHaptic("light");
	}, [step]);

	const select = (next: number) => {
		if (next === step) return;
		if (!isControlled) setInternalStep(next);
		onStepChange?.(next);
	};

	const handleKeyDown = (event: KeyboardEvent<HTMLOListElement>) => {
		const keys = ["ArrowLeft", "ArrowRight", "ArrowUp", "ArrowDown"];
		if (![...keys, "Home", "End"].includes(event.key)) return;
		const triggers = Array.from(
			event.currentTarget.querySelectorAll<HTMLButtonElement>(
				"[data-slot='step-progress-trigger']:not(:disabled)",
			),
		);
		const current = triggers.indexOf(event.target as HTMLButtonElement);
		if (current === -1) return;
		event.preventDefault();
		const last = triggers.length - 1;
		const next =
			event.key === "Home"
				? 0
				: event.key === "End"
					? last
					: event.key === "ArrowLeft" || event.key === "ArrowUp"
						? Math.max(0, current - 1)
						: Math.min(last, current + 1);
		triggers[next]?.focus();
	};

	const horizontal = orientation === "horizontal";

	return (
		<nav
			data-slot="step-progress"
			data-orientation={orientation}
			aria-label={ariaLabel}
			className={cn("w-full", className)}
			{...props}
		>
			<ol
				onKeyDown={handleKeyDown}
				className={cn("flex", horizontal ? "flex-row" : "flex-col")}
			>
				{items.map((item, index) => (
					<StepProgressItem
						// Steps are positional: the index is the identity.
						key={index}
						index={index}
						label={item.label}
						description={item.description}
						error={item.error ?? false}
						state={
							index < step
								? "complete"
								: index === step
									? "current"
									: "upcoming"
						}
						last={index === count - 1}
						horizontal={horizontal}
						progress={progress}
						reducedMotion={reducedMotion}
						onSelect={interactive ? () => select(index) : undefined}
					/>
				))}
			</ol>
			<span role="status" aria-live="polite" className="sr-only">
				{announcement}
			</span>
		</nav>
	);
}

interface StepProgressItemProps {
	index: number;
	label: string;
	description?: string;
	error: boolean;
	state: StepState;
	last: boolean;
	horizontal: boolean;
	progress: MotionValue<number>;
	reducedMotion: boolean;
	onSelect?: () => void;
}

function StepProgressItem({
	index,
	label,
	description,
	error,
	state,
	last,
	horizontal,
	progress,
	reducedMotion,
	onSelect,
}: StepProgressItemProps) {
	const dotRef = useRef<HTMLSpanElement>(null);
	const mounted = useRef(false);
	const [reached, setReached] = useState(
		() => progress.get() >= index - REACH_EPSILON,
	);
	useMotionValueEvent(progress, "change", (value) =>
		setReached(value >= index - REACH_EPSILON),
	);

	// A dot lights up when the fill arrives, not when the step changes, so the
	// rail reads as one continuous motion. While the fill retracts past a dot
	// that is no longer reached, it keeps its last look until the fill leaves.
	const shownRef = useRef<StepState>("upcoming");
	const shown: StepState = !reached
		? "upcoming"
		: state === "upcoming"
			? shownRef.current
			: state;
	useEffect(() => {
		shownRef.current = shown;
	});

	const wasReached = useRef(reached);
	const wasShown = useRef(shown);
	useEffect(() => {
		mounted.current = true;
		const arrived = reached && !wasReached.current;
		// The fill never moves past the last dot, so finishing the rail pops it
		// in place as its check draws.
		const finished =
			last && shown === "complete" && wasShown.current !== "complete";
		wasReached.current = reached;
		wasShown.current = shown;
		if (!(arrived || finished) || reducedMotion || !dotRef.current) return;
		const controls = animate(
			dotRef.current,
			{ scale: [0.85, 1] },
			ARRIVE_SPRING,
		);
		return () => controls.stop();
	}, [reached, shown, last, reducedMotion]);

	const fill = useTransform(progress, (value) => clamp(value - index, 0, 1));
	const look = error ? "error" : shown;
	// Interactive rails render every step as the same button, so focus stays
	// put when the step you activate turns current. Upcoming steps are disabled.
	const interactive = onSelect !== undefined;
	const clickable = interactive && state === "complete";
	const Trigger = interactive ? "button" : "div";

	return (
		<li
			data-slot="step-progress-step"
			data-state={state}
			data-error={error || undefined}
			aria-current={state === "current" ? "step" : undefined}
			className={cn(
				"relative min-w-0",
				horizontal ? "@container flex flex-1 basis-0 justify-center" : "flex",
				!horizontal && !last && "pb-7",
			)}
		>
			{last ? null : (
				<span
					aria-hidden="true"
					data-slot="step-progress-connector"
					className={cn(
						"pointer-events-none absolute overflow-hidden rounded-full bg-border",
						horizontal
							? "start-[calc(50%+1.125rem)] top-[11px] h-0.5 w-[calc(100%-2.25rem)]"
							: "start-[11px] top-[1.875rem] bottom-1.5 w-0.5",
					)}
				>
					<motion.span
						data-slot="step-progress-fill"
						className={cn(
							"absolute inset-0 rounded-full bg-primary",
							horizontal ? "origin-left rtl:origin-right" : "origin-top",
						)}
						style={horizontal ? { scaleX: fill } : { scaleY: fill }}
					/>
				</span>
			)}

			<Trigger
				{...(interactive
					? {
							type: "button" as const,
							disabled: state === "upcoming",
							onClick: clickable ? onSelect : undefined,
						}
					: undefined)}
				data-slot={interactive ? "step-progress-trigger" : undefined}
				className={cn(
					"group/step flex min-w-0 rounded-xl outline-none",
					// The padding clears the dot's 4px halo, so the focus ring never
					// cuts through it; the negative margin keeps the dot on the rail.
					horizontal
						? "-mt-1.5 flex-col items-center gap-2 px-1.5 pt-1.5 pb-1 text-center"
						: "-m-1.5 flex-row items-start gap-3 p-1.5 text-start",
					interactive &&
						"[-webkit-tap-highlight-color:transparent] focus-visible:ring-3 focus-visible:ring-ring/50",
					clickable &&
						"cursor-pointer transition-transform duration-150 ease-out active:scale-[0.97]",
				)}
			>
				<span
					ref={dotRef}
					data-slot="step-progress-indicator"
					data-look={look}
					className={cn(
						"relative grid size-6 shrink-0 place-items-center rounded-full border font-semibold text-[11px] tabular-nums transition-[background-color,border-color,color,box-shadow] duration-200 ease-out",
						// Hollow dots stay see-through so they sit on any surface, a card
						// included; connectors stop short of them, so nothing shows inside.
						look === "upcoming" &&
							"border-border bg-transparent text-muted-foreground",
						look === "current" &&
							"border-[1.5px] border-primary bg-transparent text-primary ring-4 ring-primary/12 dark:ring-primary/25",
						look === "complete" &&
							"border-primary bg-primary text-primary-foreground",
						look === "error" &&
							"border-destructive bg-destructive text-white ring-4 ring-destructive/15 dark:ring-destructive/25",
						clickable &&
							"[@media(hover:hover)]:group-hover/step:ring-4 [@media(hover:hover)]:group-hover/step:ring-primary/12 dark:[@media(hover:hover)]:group-hover/step:ring-primary/25",
					)}
				>
					<Glyph
						look={look}
						index={index}
						animateIn={mounted.current && !reducedMotion}
					/>
				</span>

				<span
					className={cn(
						"flex min-w-0 flex-col gap-0.5",
						!horizontal && "pt-0.5",
						// Under 64px a column can't fit a word beside its neighbours, e.g.
						// five steps on a phone, so only the current label shows. The
						// others fade out but keep their space and accessible names.
						horizontal && "transition-opacity duration-200 ease-out",
						horizontal &&
							(shown === "current"
								? "@max-[4rem]:whitespace-nowrap"
								: "@max-[4rem]:opacity-0"),
					)}
				>
					<span
						data-slot="step-progress-label"
						className={cn(
							"text-balance break-words font-medium leading-5 transition-colors duration-200",
							// Columns narrower than 72px, e.g. five steps on a phone, step down a size.
							horizontal ? "@[4.5rem]:text-[13px] text-xs" : "text-[13px]",
							look === "upcoming" && "text-muted-foreground",
							look === "current" && "text-foreground",
							look === "complete" &&
								"text-foreground/75 [@media(hover:hover)]:group-hover/step:text-foreground",
							look === "error" && "text-destructive",
						)}
					>
						{label}
						{state === "complete" ? (
							<span className="sr-only">, completed</span>
						) : null}
						{error ? <span className="sr-only">, has an error</span> : null}
					</span>
					{description ? (
						<span
							data-slot="step-progress-description"
							className="text-pretty text-muted-foreground text-xs leading-4"
						>
							{description}
						</span>
					) : null}
				</span>
			</Trigger>
		</li>
	);
}

function Glyph({
	look,
	index,
	animateIn,
}: {
	look: StepState | "error";
	index: number;
	animateIn: boolean;
}) {
	if (look === "error") return <span aria-hidden="true">!</span>;
	// An SVG circle stays round at fractional zoom levels, where a rounded box
	// can snap to an oval.
	if (look === "current")
		return (
			<svg
				aria-hidden="true"
				viewBox="0 0 8 8"
				className="size-2 overflow-visible"
			>
				<circle cx="4" cy="4" r="4" fill="currentColor" />
			</svg>
		);
	if (look === "upcoming") return <span aria-hidden="true">{index + 1}</span>;
	return (
		<svg
			aria-hidden="true"
			viewBox="0 0 24 24"
			fill="none"
			stroke="currentColor"
			strokeWidth={3}
			strokeLinecap="round"
			strokeLinejoin="round"
			className="size-3.5"
		>
			<motion.path
				d="M5 12.5l4.5 4.5L19 7.5"
				initial={animateIn ? { pathLength: 0 } : false}
				animate={{ pathLength: 1 }}
				transition={CHECK_DRAW}
			/>
		</svg>
	);
}
