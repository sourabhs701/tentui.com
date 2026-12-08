"use client";

import { Dialog as DialogPrimitive } from "@base-ui/react/dialog";
import { LoaderCircleIcon, PauseIcon, PlayIcon, XIcon } from "lucide-react";
import {
	type AnimationPlaybackControls,
	animate,
	type MotionValue,
	motion,
	useMotionTemplate,
	useMotionValue,
	useMotionValueEvent,
	useReducedMotion,
	useTransform,
} from "motion/react";
import {
	type ComponentProps,
	createContext,
	type KeyboardEvent,
	type PointerEvent,
	type ReactNode,
	type Ref,
	useCallback,
	useContext,
	useEffect,
	useLayoutEffect,
	useRef,
	useState,
} from "react";
import { useWebHaptics } from "web-haptics/react";
import { cn } from "@/lib/utils";

// Timing.
/** How long an image stays up when the item sets no `duration`, in ms. */
const DEFAULT_DURATION = 5000;
/** Press length, in ms, after which a tap becomes a hold that pauses. */
const HOLD_DELAY = 200;

// Motion.
const slideSpring = { type: "spring", stiffness: 300, damping: 34 } as const;
/** Reduced motion swaps the slide for this cross-fade. */
const fadeTransition = { duration: 0.2, ease: [0.23, 1, 0.32, 1] } as const;
const chromeTransition = { duration: 0.2, ease: [0.23, 1, 0.32, 1] } as const;

// Gestures.
/** Pointer travel, in px, before a press picks an axis. */
const AXIS_SLOP = 8;
/** Share of the width a release must cover to change story. */
const SWIPE_DISTANCE = 0.22;
/** Sideways release speed, in px/s, that changes story from anywhere. */
const SWIPE_VELOCITY = 400;
/** Share of the height a downward release must cover to close. */
const DISMISS_DISTANCE = 0.2;
/** Downward release speed, in px/s, that closes from anywhere. */
const DISMISS_VELOCITY = 700;
/** The viewer shrinks by this much at a full-height pull. */
const DISMISS_SCALE = 0.2;
/** Ms of pointer samples used for the release speed. */
const VELOCITY_WINDOW = 100;

export interface StoryReelsItem {
	src: string;
	type: "image" | "video";
	/** How long an image stays up, in ms. Videos run for their own length. */
	duration?: number;
	/** Describes the image, or names the video. Announced with the story number. */
	alt?: string;
	/** Still shown while a video loads. */
	poster?: string;
	/** WebVTT captions for a video, shown by default. */
	captions?: string;
	/** Content laid over the bottom of the media, such as a caption. */
	overlay?: ReactNode;
}

export interface StoryReelsProps
	extends Omit<ComponentProps<"div">, "children"> {
	items: StoryReelsItem[];
	/** Controlled story index. */
	index?: number;
	/** Story shown first when uncontrolled. */
	defaultIndex?: number;
	/** Called when a tap, swipe, key, or the timer moves to another story. */
	onIndexChange?: (index: number) => void;
	/** Called when the last story finishes, or on a tap forward from it. */
	onComplete?: () => void;
	/** Enables pull-down to close, the close button, and Escape. */
	onClose?: () => void;
	/** Holds the timer, for example while the viewer is covered. */
	paused?: boolean;
	/** Image duration, in ms, for items that set none. */
	defaultDuration?: number;
	/** Shown under the progress rail, beside the controls. */
	header?: ReactNode;
	/** Accessible name of the viewer. */
	label?: string;
}

type Gesture = {
	pointerId: number;
	startX: number;
	startY: number;
	left: number;
	width: number;
	height: number;
	axis: "x" | "y" | "none" | null;
	held: boolean;
	timer: number;
	samples: { t: number; x: number; y: number }[];
};

/** Set when the reel renders inside `StoryReelsDialogContent`. */
const DialogContext = createContext<{
	dismissProgress: MotionValue<number>;
} | null>(null);

const INTERACTIVE = "button, a, input, select, textarea, video[controls]";

function clamp(value: number, min: number, max: number) {
	return Math.min(Math.max(value, min), max);
}

/** Resistance past an edge: the further the pull, the less it follows. */
function rubberband(distance: number, dimension: number) {
	const constant = 0.55;
	return (
		(distance * dimension * constant) /
		(dimension + constant * Math.abs(distance))
	);
}

/** Pointer speed over the last few samples; zero if it rested before letting go. */
function releaseVelocity(samples: Gesture["samples"], releasedAt: number) {
	const first = samples[0];
	const last = samples.at(-1);
	if (!first || !last || last.t === first.t) return { x: 0, y: 0 };
	if (releasedAt - last.t > VELOCITY_WINDOW) return { x: 0, y: 0 };
	const seconds = (last.t - first.t) / 1000;
	return { x: (last.x - first.x) / seconds, y: (last.y - first.y) / seconds };
}

function StoryReels({
	items,
	index: indexProp,
	defaultIndex = 0,
	onIndexChange,
	onComplete,
	onClose,
	paused = false,
	defaultDuration = DEFAULT_DURATION,
	header,
	label = "Stories",
	className,
	onKeyDown,
	onFocus,
	onBlur,
	ref,
	...props
}: StoryReelsProps) {
	const dialog = useContext(DialogContext);
	const reduceMotion = useReducedMotion() ?? false;
	const { trigger: haptic } = useWebHaptics();

	const count = items.length;
	const lastIndex = Math.max(count - 1, 0);
	const [internalIndex, setInternalIndex] = useState(defaultIndex);
	const index = clamp(indexProp ?? internalIndex, 0, lastIndex);
	const item = items[index] as StoryReelsItem | undefined;

	const [userPaused, setUserPaused] = useState(false);
	const [holding, setHolding] = useState(false);
	const [dragging, setDragging] = useState(false);
	const [tabHidden, setTabHidden] = useState(false);
	const [inView, setInView] = useState(true);
	const [completed, setCompleted] = useState(false);
	const [focused, setFocused] = useState(false);
	const [ready, setReady] = useState<ReadonlySet<string>>(() => new Set());
	/** Videos whose autoplay the browser refused; they fall back to native controls. */
	const [blocked, setBlocked] = useState<ReadonlySet<string>>(() => new Set());

	const isReady = item ? ready.has(item.src) : false;
	const running =
		!!item &&
		isReady &&
		!userPaused &&
		!holding &&
		!dragging &&
		!tabHidden &&
		inView &&
		!paused &&
		!completed;
	const canDismiss = !!onClose && !reduceMotion;

	const rootRef = useRef<HTMLDivElement | null>(null);
	const meterRef = useRef<HTMLDivElement>(null);
	const videos = useRef(new Map<number, HTMLVideoElement>());
	const elapsed = useRef(0);
	const gesture = useRef<Gesture | null>(null);
	const stageHeight = useRef(1);
	const slideAnimation = useRef<AnimationPlaybackControls | null>(null);
	/** Release speed, in stories per second, handed to the next slide spring. */
	const pendingVelocity = useRef(0);
	const shownIndex = useRef(index);
	/** The index a step should start from, ahead of the next render. */
	const latestIndex = useRef(index);
	/** Moves past the active story; kept current so the clock needn't restart. */
	const advance = useRef(() => {});

	// The active segment's fill, and the track's position in stories.
	const progress = useMotionValue(0);
	const position = useMotionValue(index);
	const dragX = useMotionValue(0);
	const dragY = useMotionValue(0);

	const fillTransform = useTransform(
		progress,
		(value) => `translateX(${(value - 1) * 100}%)`,
	);
	const trackOffset = useTransform(position, (value) => value * -100);
	const trackTransform = useMotionTemplate`translateX(calc(${trackOffset}% + ${dragX}px))`;
	const dismissProgress = useTransform(dragY, (y) =>
		clamp(y / stageHeight.current, 0, 1),
	);
	const dismissScale = useTransform(
		dismissProgress,
		(value) => 1 - value * DISMISS_SCALE,
	);
	const stageTransform = useMotionTemplate`translateY(${dragY}px) scale(${dismissScale})`;
	const stageOpacity = useTransform(dismissProgress, [0, 1], [1, 0.5]);

	useMotionValueEvent(dismissProgress, "change", (value) => {
		dialog?.dismissProgress.set(value);
	});

	const setRootRef = useCallback(
		(node: HTMLDivElement | null) => {
			rootRef.current = node;
			if (typeof ref === "function") ref(node);
			else if (ref) (ref as { current: HTMLDivElement | null }).current = node;
		},
		[ref],
	);

	const setIndex = useCallback(
		(next: number) => {
			latestIndex.current = next;
			if (indexProp === undefined) setInternalIndex(next);
			onIndexChange?.(next);
		},
		[indexProp, onIndexChange],
	);

	const complete = useCallback(() => {
		progress.set(1);
		setCompleted(true);
		onComplete?.();
	}, [onComplete, progress]);

	const restart = useCallback(() => {
		elapsed.current = 0;
		progress.set(0);
		setCompleted(false);
		const video = videos.current.get(index);
		if (video) video.currentTime = 0;
	}, [index, progress]);

	/** Steps one story; forward from the last completes, back from the first restarts. */
	const step = useCallback(
		(direction: 1 | -1) => {
			void haptic("light");
			const from = latestIndex.current;
			if (direction === 1) {
				if (from < lastIndex) setIndex(from + 1);
				else complete();
			} else if (from > 0) setIndex(from - 1);
			else restart();
		},
		[complete, haptic, lastIndex, restart, setIndex],
	);

	const togglePause = useCallback(() => {
		void haptic("light");
		setUserPaused((value) => !value);
	}, [haptic]);

	const markReady = useCallback((src: string) => {
		setReady((current) =>
			current.has(src) ? current : new Set(current).add(src),
		);
	}, []);

	useLayoutEffect(() => {
		latestIndex.current = index;
		advance.current = () => {
			if (index < lastIndex) setIndex(index + 1);
			else complete();
		};
	});

	// A reel opened in the dialog starts with the backdrop fully shown, even if
	// the last one closed mid-pull.
	useEffect(() => {
		dialog?.dismissProgress.set(0);
	}, [dialog]);

	// A new story starts from zero and slides in, carrying any swipe's speed.
	useLayoutEffect(() => {
		if (shownIndex.current === index) return;
		shownIndex.current = index;
		elapsed.current = 0;
		progress.set(0);
		setCompleted(false);
		const video = videos.current.get(index);
		if (video) video.currentTime = 0;

		slideAnimation.current?.stop();
		if (reduceMotion) position.set(index);
		else {
			slideAnimation.current = animate(position, index, {
				...slideSpring,
				velocity: pendingVelocity.current,
			});
		}
		pendingVelocity.current = 0;
	}, [index, position, progress, reduceMotion]);

	// The clock: a frame loop that only runs while nothing holds it, so a pause
	// resumes from exactly where it stopped. Videos report their own progress.
	const isVideo = item?.type === "video";
	const duration = item?.duration ?? defaultDuration;
	useEffect(() => {
		if (!running) return;
		let previous = performance.now();
		let frame = 0;

		const tick = (now: number) => {
			let value: number;
			if (isVideo) {
				const video = videos.current.get(index);
				// Some browsers end a video a hair short of its duration.
				value = video?.ended
					? 1
					: video && video.duration > 0
						? video.currentTime / video.duration
						: 0;
			} else {
				elapsed.current += now - previous;
				value = Math.min(elapsed.current / duration, 1);
			}
			previous = now;
			progress.set(value);
			meterRef.current?.setAttribute(
				"aria-valuenow",
				String(Math.floor(value * 10) * 10),
			);
			if (value >= 1) {
				advance.current();
				return;
			}
			frame = requestAnimationFrame(tick);
		};

		frame = requestAnimationFrame(tick);
		return () => cancelAnimationFrame(frame);
	}, [duration, index, isVideo, progress, running]);

	// Only the active video plays, and only while the clock runs.
	useEffect(() => {
		for (const [videoIndex, video] of videos.current) {
			if (videoIndex !== index) video.pause();
		}
		const video = item?.type === "video" ? videos.current.get(index) : null;
		if (!video || !item) return;
		if (!running) {
			video.pause();
			return;
		}
		if (blocked.has(item.src)) return;
		video.play().catch((error: unknown) => {
			if (error instanceof DOMException && error.name === "NotAllowedError") {
				setBlocked((current) => new Set(current).add(item.src));
			}
		});
	}, [blocked, index, item, running]);

	// Pause while the tab is hidden or the viewer is mostly off screen.
	useEffect(() => {
		const sync = () => setTabHidden(document.hidden);
		sync();
		document.addEventListener("visibilitychange", sync);
		return () => document.removeEventListener("visibilitychange", sync);
	}, []);

	useEffect(() => {
		const node = rootRef.current;
		if (!node || count === 0) return;
		const observer = new IntersectionObserver(
			([entry]) => setInView(entry?.isIntersecting ?? true),
			{ threshold: 0.5 },
		);
		observer.observe(node);
		return () => observer.disconnect();
	}, [count]);

	if (!item) return null;

	function handlePointerDown(event: PointerEvent<HTMLDivElement>) {
		if (gesture.current || event.button !== 0) return;
		if ((event.target as Element).closest(INTERACTIVE)) return;
		const rect = event.currentTarget.getBoundingClientRect();
		try {
			event.currentTarget.setPointerCapture(event.pointerId);
		} catch {
			// The pointer is already gone; the gesture still runs on bubbling events.
		}
		stageHeight.current = rect.height;
		const next: Gesture = {
			pointerId: event.pointerId,
			startX: event.clientX,
			startY: event.clientY,
			left: rect.left,
			width: rect.width,
			height: rect.height,
			axis: null,
			held: false,
			samples: [{ t: event.timeStamp, x: event.clientX, y: event.clientY }],
			timer: window.setTimeout(() => {
				next.held = true;
				setHolding(true);
				void haptic("light");
			}, HOLD_DELAY),
		};
		gesture.current = next;
	}

	function handlePointerMove(event: PointerEvent<HTMLDivElement>) {
		const current = gesture.current;
		if (!current || current.pointerId !== event.pointerId) return;
		const dx = event.clientX - current.startX;
		const dy = event.clientY - current.startY;
		current.samples.push({
			t: event.timeStamp,
			x: event.clientX,
			y: event.clientY,
		});
		while (
			current.samples.length > 2 &&
			event.timeStamp - (current.samples[0]?.t ?? 0) > VELOCITY_WINDOW
		) {
			current.samples.shift();
		}

		if (current.axis === null) {
			if (Math.hypot(dx, dy) < AXIS_SLOP) return;
			window.clearTimeout(current.timer);
			if (current.held) current.axis = "none";
			else if (Math.abs(dx) > Math.abs(dy)) current.axis = "x";
			else if (dy > 0 && canDismiss) current.axis = "y";
			else current.axis = "none";
			if (current.axis === "x" || current.axis === "y") setDragging(true);
			// Catch a slide mid-flight where it is, instead of where it was going.
			if (current.axis === "x") slideAnimation.current?.stop();
		}

		if (current.axis === "x" && !reduceMotion) {
			const pastEdge =
				(dx > 0 && index === 0) || (dx < 0 && index === lastIndex);
			dragX.set(pastEdge ? rubberband(dx, current.width) : dx);
		} else if (current.axis === "y") {
			dragY.set(dy > 0 ? dy : rubberband(dy, current.height) * 0.3);
		}
	}

	function settleSlide(dx: number, velocityX: number, width: number) {
		const fast = Math.abs(velocityX) > SWIPE_VELOCITY;
		const far = Math.abs(dx) > width * SWIPE_DISTANCE;
		const direction = fast ? -Math.sign(velocityX) : far ? -Math.sign(dx) : 0;
		const target = clamp(index + direction, 0, lastIndex);
		const velocity = -velocityX / width;

		// Fold the drag into the track's position so the spring starts where the
		// finger let go, at the finger's speed.
		position.set(position.get() - dragX.get() / width);
		dragX.set(0);
		if (target !== index) {
			void haptic("light");
			pendingVelocity.current = velocity;
			setIndex(target);
			return;
		}
		slideAnimation.current?.stop();
		slideAnimation.current = reduceMotion
			? null
			: animate(position, index, { ...slideSpring, velocity });
	}

	function settleDismiss(dy: number, velocityY: number, height: number) {
		if (dy > height * DISMISS_DISTANCE || velocityY > DISMISS_VELOCITY) {
			void haptic("light");
			onClose?.();
			// If the viewer stays mounted, ease it back once the close has had time to play.
			animate(dragY, 0, { ...slideSpring, delay: 0.4 });
			return;
		}
		animate(dragY, 0, { ...slideSpring, velocity: velocityY });
	}

	function handlePointerUp(event: PointerEvent<HTMLDivElement>) {
		const current = gesture.current;
		if (!current || current.pointerId !== event.pointerId) return;
		gesture.current = null;
		window.clearTimeout(current.timer);
		const velocity = releaseVelocity(current.samples, event.timeStamp);

		if (current.axis === "x") {
			settleSlide(event.clientX - current.startX, velocity.x, current.width);
		} else if (current.axis === "y") {
			settleDismiss(event.clientY - current.startY, velocity.y, current.height);
		} else if (current.axis === null && !current.held) {
			step(event.clientX - current.left < current.width / 2 ? -1 : 1);
		}
		setHolding(false);
		setDragging(false);
	}

	function handlePointerCancel(event: PointerEvent<HTMLDivElement>) {
		const current = gesture.current;
		if (!current || current.pointerId !== event.pointerId) return;
		gesture.current = null;
		window.clearTimeout(current.timer);
		if (current.axis === "x") settleSlide(0, 0, current.width);
		animate(dragY, 0, slideSpring);
		setHolding(false);
		setDragging(false);
	}

	function handleKeyDown(event: KeyboardEvent<HTMLDivElement>) {
		onKeyDown?.(event);
		if (event.defaultPrevented) return;
		const fromControl =
			event.target !== event.currentTarget &&
			(event.target as Element).closest(INTERACTIVE);

		switch (event.key) {
			case "ArrowRight":
				step(1);
				break;
			case "ArrowLeft":
				step(-1);
				break;
			case " ":
				if (fromControl) return;
				togglePause();
				break;
			case "Escape":
				// Inside the dialog, the dialog itself closes on Escape.
				if (!onClose || dialog) return;
				onClose();
				break;
			default:
				return;
		}
		event.preventDefault();
	}

	const storyLabel = `Story ${index + 1} of ${count}`;
	const pauseLabel = userPaused ? "Play stories" : "Pause stories";

	return (
		<div
			{...props}
			ref={setRootRef}
			role="group"
			aria-roledescription="stories"
			aria-label={label}
			// biome-ignore lint/a11y/noNoninteractiveTabindex: the reel takes focus as one stop for its arrow, Space, and Escape keys
			tabIndex={0}
			data-slot="story-reels"
			data-state={running ? "playing" : "paused"}
			onKeyDown={handleKeyDown}
			onFocus={(event) => {
				onFocus?.(event);
				setFocused(true);
			}}
			onBlur={(event) => {
				onBlur?.(event);
				if (!event.currentTarget.contains(event.relatedTarget)) {
					setFocused(false);
				}
			}}
			className={cn(
				"relative isolate aspect-9/16 w-full max-w-xs select-none rounded-2xl outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2 focus-visible:ring-offset-background",
				className,
			)}
		>
			<motion.div
				data-slot="story-reels-stage"
				aria-busy={!isReady}
				onPointerDown={handlePointerDown}
				onPointerMove={handlePointerMove}
				onPointerUp={handlePointerUp}
				onPointerCancel={handlePointerCancel}
				onContextMenu={(event) => event.preventDefault()}
				style={{ transform: stageTransform, opacity: stageOpacity }}
				className={cn(
					"absolute inset-0 cursor-pointer overflow-hidden rounded-[inherit] bg-neutral-950 text-white [-webkit-touch-callout:none]",
					canDismiss ? "touch-none" : "touch-pan-y",
				)}
			>
				<motion.div
					className="absolute inset-0"
					style={reduceMotion ? undefined : { transform: trackTransform }}
				>
					{items.map((story, storyIndex) => (
						<StorySlide
							key={storyIndex}
							story={story}
							storyIndex={storyIndex}
							distance={Math.abs(storyIndex - index)}
							position={position}
							dragX={dragX}
							reduceMotion={reduceMotion}
							showOverlay={!holding}
							controls={blocked.has(story.src)}
							onReady={markReady}
							videoRef={(node) => {
								if (node) videos.current.set(storyIndex, node);
								else videos.current.delete(storyIndex);
							}}
						/>
					))}
				</motion.div>

				{isReady ? null : (
					<motion.div
						initial={{ opacity: 0 }}
						animate={{ opacity: 1 }}
						transition={{ delay: 0.3, duration: 0.2 }}
						className="pointer-events-none absolute inset-0 grid place-items-center"
					>
						<LoaderCircleIcon
							aria-hidden="true"
							className="size-6 animate-spin text-white/80"
						/>
					</motion.div>
				)}

				<motion.div
					data-slot="story-reels-chrome"
					initial={false}
					animate={{ opacity: holding ? 0 : 1 }}
					transition={chromeTransition}
					className="pointer-events-none absolute inset-x-0 top-0 bg-linear-to-b from-black/50 via-black/20 to-transparent pb-12"
				>
					<div className="flex gap-1 px-3 pt-3 max-sm:in-data-[slot=story-reels-dialog]:pt-[max(0.75rem,env(safe-area-inset-top))]">
						{items.map((_, storyIndex) =>
							storyIndex === index ? (
								<div
									key={storyIndex}
									ref={meterRef}
									role="progressbar"
									aria-label={storyLabel}
									aria-valuemin={0}
									aria-valuemax={100}
									aria-valuenow={0}
									data-slot="story-reels-segment"
									data-state="active"
									className="relative h-0.5 flex-1 overflow-hidden rounded-full bg-white/35"
								>
									<motion.div
										className="absolute inset-0 rounded-full bg-white"
										style={{ transform: fillTransform }}
									/>
								</div>
							) : (
								<div
									key={storyIndex}
									aria-hidden="true"
									data-slot="story-reels-segment"
									data-state={storyIndex < index ? "complete" : "upcoming"}
									className="relative h-0.5 flex-1 overflow-hidden rounded-full bg-white/35"
								>
									{storyIndex < index ? (
										<div className="absolute inset-0 rounded-full bg-white" />
									) : null}
								</div>
							),
						)}
					</div>

					<div className="flex min-h-11 items-center gap-0.5 py-1.5 pr-1 pl-3">
						<div className="min-w-0 flex-1">{header}</div>
						<button
							type="button"
							aria-label={pauseLabel}
							title={pauseLabel}
							data-slot="story-reels-pause"
							onClick={togglePause}
							className="pointer-events-auto grid size-9 shrink-0 cursor-pointer place-items-center rounded-full text-white/90 outline-none transition-[background-color,transform] duration-150 ease-out [-webkit-tap-highlight-color:transparent] hover:bg-white/15 focus-visible:ring-2 focus-visible:ring-white/80 active:scale-95"
						>
							{userPaused ? (
								<PlayIcon aria-hidden="true" className="size-4 fill-current" />
							) : (
								<PauseIcon aria-hidden="true" className="size-4 fill-current" />
							)}
						</button>
						{onClose ? (
							<button
								type="button"
								aria-label="Close stories"
								title="Close stories"
								data-slot="story-reels-close"
								onClick={onClose}
								className="pointer-events-auto grid size-9 shrink-0 cursor-pointer place-items-center rounded-full text-white/90 outline-none transition-[background-color,transform] duration-150 ease-out [-webkit-tap-highlight-color:transparent] hover:bg-white/15 focus-visible:ring-2 focus-visible:ring-white/80 active:scale-95"
							>
								<XIcon aria-hidden="true" className="size-5" />
							</button>
						) : null}
					</div>
				</motion.div>

				{/* A hairline edge keeps the card's shape on a dark page; a full-bleed phone dialog drops it. */}
				<div
					aria-hidden="true"
					className="pointer-events-none absolute inset-0 rounded-[inherit] ring-1 ring-black/5 ring-inset max-sm:in-data-[slot=story-reels-dialog]:hidden dark:ring-white/10"
				/>

				<span aria-live="polite" className="sr-only">
					{focused ? `${storyLabel}${item.alt ? `: ${item.alt}` : ""}` : ""}
				</span>
			</motion.div>
		</div>
	);
}

function StorySlide({
	story,
	storyIndex,
	distance,
	position,
	dragX,
	reduceMotion,
	showOverlay,
	controls,
	onReady,
	videoRef,
}: {
	story: StoryReelsItem;
	storyIndex: number;
	/** Stories away from the active one. */
	distance: number;
	/** The track's position, in stories. */
	position: MotionValue<number>;
	/** The live sideways drag, in px. */
	dragX: MotionValue<number>;
	reduceMotion: boolean;
	showOverlay: boolean;
	controls: boolean;
	onReady: (src: string) => void;
	videoRef: Ref<HTMLVideoElement>;
}) {
	const active = distance === 0;
	// Neighbours mount so they are loaded before they are needed; the rest wait.
	const mounted = distance <= 2;
	const preload = distance <= 1;
	// At rest a neighbour sits a whole width away, but a fractional width can
	// still bleed a 1px sliver of it past the stage's edge, so a slide shows
	// only while it is at least partly on screen.
	const visibility = useTransform(
		[position, dragX],
		([track, drag]: number[]) => {
			const offset = Math.abs((track ?? 0) - storyIndex);
			return offset < 1 || (offset === 1 && drag !== 0) ? "visible" : "hidden";
		},
	);

	return (
		<motion.div
			aria-hidden={!active}
			inert={!active}
			data-slot="story-reels-slide"
			data-index={storyIndex}
			initial={false}
			animate={{ opacity: reduceMotion && !active ? 0 : 1 }}
			transition={fadeTransition}
			style={
				reduceMotion
					? undefined
					: { transform: `translateX(${storyIndex * 100}%)`, visibility }
			}
			className="absolute inset-0"
		>
			{!mounted ? null : story.type === "video" ? (
				<video
					ref={videoRef}
					src={story.src}
					poster={story.poster}
					aria-label={story.alt}
					muted
					playsInline
					controls={controls}
					preload={preload ? "auto" : "metadata"}
					onCanPlay={() => onReady(story.src)}
					onError={() => onReady(story.src)}
					className="size-full object-cover"
				>
					{story.captions ? (
						<track kind="captions" src={story.captions} default />
					) : null}
				</video>
			) : (
				// biome-ignore lint/performance/noImgElement: plain image so any host works without loader config
				<img
					ref={(node) => {
						if (node?.complete && node.naturalWidth > 0) onReady(story.src);
					}}
					src={story.src}
					alt={story.alt ?? ""}
					draggable={false}
					decoding="async"
					loading={preload ? "eager" : "lazy"}
					onLoad={() => onReady(story.src)}
					onError={() => onReady(story.src)}
					className="size-full object-cover"
				/>
			)}
			{story.overlay ? (
				<motion.div
					initial={false}
					animate={{ opacity: showOverlay ? 1 : 0 }}
					transition={chromeTransition}
					className="absolute inset-x-0 bottom-0 bg-linear-to-t from-black/60 via-black/25 to-transparent px-3 pt-20 pb-4 max-sm:in-data-[slot=story-reels-dialog]:pb-[max(1rem,env(safe-area-inset-bottom))]"
				>
					{story.overlay}
				</motion.div>
			) : null}
		</motion.div>
	);
}

type StoryReelsDialogProps = {
	open?: boolean;
	defaultOpen?: boolean;
	onOpenChange?: (open: boolean) => void;
	children?: ReactNode;
};

const DialogCloseContext = createContext<(() => void) | null>(null);

/** Opens the reel full screen. Pair with `StoryReelsTrigger` and `StoryReelsDialogContent`. */
function StoryReelsDialog({
	open: openProp,
	defaultOpen = false,
	onOpenChange,
	children,
}: StoryReelsDialogProps) {
	const [internalOpen, setInternalOpen] = useState(defaultOpen);
	const open = openProp ?? internalOpen;

	const setOpen = useCallback(
		(next: boolean) => {
			if (openProp === undefined) setInternalOpen(next);
			onOpenChange?.(next);
		},
		[onOpenChange, openProp],
	);
	const close = useCallback(() => setOpen(false), [setOpen]);

	return (
		<DialogPrimitive.Root open={open} onOpenChange={setOpen}>
			<DialogCloseContext.Provider value={close}>
				{children}
			</DialogCloseContext.Provider>
		</DialogPrimitive.Root>
	);
}

function StoryReelsTrigger(props: DialogPrimitive.Trigger.Props) {
	return <DialogPrimitive.Trigger data-slot="story-reels-trigger" {...props} />;
}

/** The reel as a modal: full bleed on phones, a centered 9:16 card on wider screens. */
function StoryReelsDialogContent({
	className,
	index: indexProp,
	defaultIndex = 0,
	onIndexChange,
	...props
}: Omit<StoryReelsProps, "onClose">) {
	const close = useContext(DialogCloseContext);
	const reelRef = useRef<HTMLDivElement>(null);
	const dismissProgress = useMotionValue(0);
	const scrimOpacity = useTransform(dismissProgress, [0, 1], [1, 0]);
	const [internalIndex, setInternalIndex] = useState(defaultIndex);
	const index = indexProp ?? internalIndex;
	const [context] = useState(() => ({ dismissProgress }));

	const handleIndexChange = useCallback(
		(next: number) => {
			if (indexProp === undefined) setInternalIndex(next);
			onIndexChange?.(next);
		},
		[indexProp, onIndexChange],
	);

	if (props.items.length === 0) return null;

	return (
		<DialogPrimitive.Portal>
			<DialogPrimitive.Backdrop className="fixed inset-0 z-50 transition-opacity duration-200 ease-out data-ending-style:opacity-0 data-starting-style:opacity-0">
				<motion.div
					style={{ opacity: scrimOpacity }}
					className="absolute inset-0 bg-black/85 backdrop-blur-sm"
				/>
			</DialogPrimitive.Backdrop>
			<DialogPrimitive.Popup
				aria-label={`Story ${clamp(index, 0, props.items.length - 1) + 1} of ${props.items.length}`}
				aria-modal="true"
				initialFocus={reelRef}
				data-slot="story-reels-dialog"
				onClick={(event) => {
					if (event.target === event.currentTarget) close?.();
				}}
				className="fixed inset-0 z-50 grid place-items-center outline-none transition-[opacity,transform] duration-200 ease-[cubic-bezier(0.23,1,0.32,1)] data-ending-style:scale-95 data-starting-style:scale-95 data-ending-style:opacity-0 data-starting-style:opacity-0 motion-reduce:data-ending-style:scale-100 motion-reduce:data-starting-style:scale-100 sm:p-6"
			>
				<DialogContext.Provider value={context}>
					<StoryReels
						{...props}
						ref={reelRef}
						index={index}
						onIndexChange={handleIndexChange}
						onClose={() => close?.()}
						className={cn(
							// Full bleed on phones: the viewport sets the size, not the 9:16 ratio.
							"aspect-auto h-dvh w-full max-w-none rounded-none sm:aspect-9/16 sm:h-[min(86dvh,800px)] sm:w-auto sm:rounded-2xl",
							className,
						)}
					/>
				</DialogContext.Provider>
			</DialogPrimitive.Popup>
		</DialogPrimitive.Portal>
	);
}

export {
	StoryReels,
	StoryReelsDialog,
	StoryReelsDialogContent,
	StoryReelsTrigger,
};
