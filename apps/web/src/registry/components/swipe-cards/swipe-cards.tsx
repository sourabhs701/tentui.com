"use client";

import { useTiks } from "@rexa-developer/tiks/react";
import { HeartIcon, LayersIcon, Undo2Icon, XIcon } from "lucide-react";
import {
	type AnimationPlaybackControls,
	animate,
	type MotionValue,
	motion,
	motionValue,
	useMotionValue,
	useReducedMotion,
	useReducedMotionConfig,
	useSpring,
	useTransform,
} from "motion/react";
import {
	Children,
	type ComponentProps,
	type KeyboardEvent,
	type ReactNode,
	type PointerEvent as ReactPointerEvent,
	type Ref,
	useCallback,
	useEffect,
	useImperativeHandle,
	useLayoutEffect,
	useRef,
	useState,
} from "react";
import { useWebHaptics } from "web-haptics/react";

import { cn } from "@/lib/utils";

export type SwipeDirection = "left" | "right";

export interface SwipeCardsHandle {
	/** Flings the top card off in `direction`, as if its button was pressed. */
	swipe: (direction: SwipeDirection) => void;
	/** Flicks the last swiped card back onto the stack. */
	undo: () => void;
}

export interface SwipeCardsProps
	extends Omit<ComponentProps<"div">, "children" | "ref"> {
	/** The cards, top first. Usually `<SwipeCard>` elements. */
	children: ReactNode;
	/** Index of the top card (controlled). Equals the card count once every card is swiped. */
	index?: number;
	/** Index of the top card on mount (uncontrolled). */
	defaultIndex?: number;
	/** Called once per committed swipe or undo with the new top index. */
	onIndexChange?: (index: number) => void;
	/** Called when a card is swiped away, with its direction and index. */
	onSwipe?: (direction: SwipeDirection, index: number) => void;
	/** Called when Undo brings a card back, with its index. */
	onUndo?: (index: number) => void;
	/** Wrap to the first card after the last one instead of showing `empty`. */
	loop?: boolean;
	/** Drag distance that commits a swipe, as a fraction of the card width. */
	threshold?: number;
	/** How many cards are visible in the stack, including the top card. */
	visibleCards?: number;
	/** Accessible name of the deck. */
	label?: string;
	/** Badge text shown when dragging right. Also used for the button and announcements. */
	likeLabel?: string;
	/** Badge text shown when dragging left. Also used for the button and announcements. */
	nopeLabel?: string;
	/** Show the Nope, Undo and Like buttons under the deck. */
	controls?: boolean;
	/** Shown in place of the stack after the last card (when `loop` is off). */
	empty?: ReactNode;
	/** Light haptic on every committed swipe (where supported). */
	haptics?: boolean;
	/** Soft swoosh sound on every fling, throttled to one per 200ms. */
	sound?: boolean;
	/** Class for the stack area. Size the cards here (defaults to a 3:4 card, 18rem wide). */
	deckClassName?: string;
	/** Imperative `swipe` and `undo` for your own controls. */
	ref?: Ref<SwipeCardsHandle>;
}

/** Max tilt while dragging, in degrees. */
const MAX_ROTATE = 12;
/** Card-widths a flung card travels before it is gone (it fades out on the way). */
const EXIT_DISTANCE = 1.35;
/** Release speed (px/s) that commits a swipe below the distance threshold. */
const FLICK_VELOCITY = 650;
/** Window of pointer samples used for the release velocity. */
const VELOCITY_WINDOW_MS = 80;
/** Movement before a press becomes a drag, so taps and inner buttons still work. */
const DRAG_SLOP = 6;
const SOUND_THROTTLE_MS = 200;
/** How far each card behind the top one sits lower, in px. */
const STACK_OFFSET = 12;
/** How much smaller each card behind the top one is. */
const STACK_SCALE = 0.07;
/** How much of a card still shows through the page colour, per step back. */
const STACK_VEIL = 0.45;

const flingSpring = { type: "spring", stiffness: 300, damping: 32 } as const;
const snapSpring = { type: "spring", stiffness: 420, damping: 40 } as const;
const undoSpring = { type: "spring", stiffness: 380, damping: 32 } as const;
const stackSpring = { type: "spring", stiffness: 380, damping: 34 } as const;
const leanSpring = { stiffness: 700, damping: 48 } as const;
const fade = { duration: 0.16, ease: "easeOut" } as const;

/** Per-card motion state. Lives outside React so a card keeps its motion when it moves from the stack to an exit. */
interface CardMotion {
	x: MotionValue<number>;
	y: MotionValue<number>;
	opacity: MotionValue<number>;
	/** +1 when grabbed on the top half, -1 on the bottom half: flips the tilt like a real card. */
	grab: MotionValue<number>;
	animation: AnimationPlaybackControls[];
}

interface Exit {
	index: number;
	direction: SwipeDirection;
}

const clamp = (value: number, min: number, max: number) =>
	Math.min(Math.max(value, min), max);

const signOf = (direction: SwipeDirection) => (direction === "right" ? 1 : -1);

function stopAll(card: CardMotion) {
	for (const animation of card.animation) animation.stop();
	card.animation = [];
}

export function SwipeCards({
	children,
	index: indexProp,
	defaultIndex = 0,
	onIndexChange,
	onSwipe,
	onUndo,
	loop = false,
	threshold = 0.35,
	visibleCards = 3,
	label = "Cards",
	likeLabel = "Like",
	nopeLabel = "Nope",
	controls = true,
	empty,
	haptics = true,
	sound = false,
	className,
	deckClassName,
	onKeyDown,
	ref,
	...props
}: SwipeCardsProps) {
	const cards = Children.toArray(children);
	const count = cards.length;
	const visible = Math.max(1, Math.floor(visibleCards));

	const [internalIndex, setInternalIndex] = useState(defaultIndex);
	const index = clamp(indexProp ?? internalIndex, 0, count);
	/** The top index we last committed; rapid swipes read it before React re-renders. */
	const indexRef = useRef(index);
	const [exits, setExits] = useState<Exit[]>([]);
	const historyRef = useRef<Exit[]>([]);
	const [canUndo, setCanUndo] = useState(false);
	const [announcement, setAnnouncement] = useState("");

	// The OS setting, or a <MotionConfig reducedMotion="always"> above us.
	const systemReduced = useReducedMotion();
	const configReduced = useReducedMotionConfig();
	const reducedMotion = Boolean(systemReduced || configReduced);
	const { trigger: haptic } = useWebHaptics();
	const { swoosh } = useTiks({ respectReducedMotion: false });
	const lastSoundRef = useRef(0);

	const rootRef = useRef<HTMLDivElement>(null);
	const deckRef = useRef<HTMLDivElement>(null);
	const width = useMotionValue(288);
	/** 0..1: how far the top card is towards committing. Drives the stack behind it. */
	const progress = useMotionValue(0);
	/** -1..1: signed progress, for the Like/Nope buttons. */
	const lean = useMotionValue(0);

	const cardsRef = useRef(new Map<number, CardMotion>());
	const cardMotion = useCallback((cardIndex: number) => {
		let card = cardsRef.current.get(cardIndex);
		if (!card) {
			card = {
				x: motionValue(0),
				y: motionValue(0),
				opacity: motionValue(1),
				grab: motionValue(1),
				animation: [],
			};
			cardsRef.current.set(cardIndex, card);
		}
		return card;
	}, []);

	// A controlled parent that jumps the index (not through us) resets the undo history.
	useEffect(() => {
		if (index === indexRef.current) return;
		indexRef.current = index;
		historyRef.current = [];
		setCanUndo(false);
	}, [index]);

	// Children have re-based their stack depth on the old progress in their own
	// layout effects (which run first); now the new top card starts from rest.
	// biome-ignore lint/correctness/useExhaustiveDependencies: runs on every index change
	useLayoutEffect(() => {
		progress.set(0);
		lean.set(0);
	}, [index, progress, lean]);

	useLayoutEffect(() => {
		const deck = deckRef.current;
		if (!deck) return;
		const measure = () => width.set(deck.offsetWidth || 288);
		measure();
		const observer = new ResizeObserver(measure);
		observer.observe(deck);
		return () => observer.disconnect();
	}, [width]);

	const commitIndex = (next: number) => {
		indexRef.current = next;
		if (indexProp === undefined) setInternalIndex(next);
		onIndexChange?.(next);
	};

	const wrap = (value: number) => (loop && count > 0 ? value % count : value);

	const announce = (message: string) => {
		// Re-set even when the text repeats so screen readers re-read it.
		setAnnouncement("");
		requestAnimationFrame(() => setAnnouncement(message));
	};

	const positionText = (top: number) =>
		top >= count ? "No more cards" : `Card ${top + 1} of ${count}`;

	const focusTopSoon = () => {
		const root = rootRef.current;
		if (!root?.contains(document.activeElement)) return;
		const active = document.activeElement as HTMLElement | null;
		if (active?.closest("[data-slot=swipe-cards-controls]")) return;
		requestAnimationFrame(() => {
			const top = root.querySelector<HTMLElement>(
				"[data-slot=swipe-cards-layer][data-top]",
			);
			(top ?? root).focus({ preventScroll: true });
		});
	};

	/** Commits a swipe of the current top card and flings it off. */
	const swipe = (
		direction: SwipeDirection,
		velocity: { x: number; y: number } = { x: 0, y: 0 },
	) => {
		const top = indexRef.current;
		if (count === 0 || top >= count) return;

		const card = cardMotion(top);
		const sign = signOf(direction);
		const w = width.get();
		stopAll(card);

		const next = wrap(top + 1);
		historyRef.current = [
			...historyRef.current.slice(-49),
			{ index: top, direction },
		];
		setCanUndo(true);
		setExits((current) => [
			...current.filter((exit) => exit.index !== top),
			{ index: top, direction },
		]);
		commitIndex(next);
		onSwipe?.(direction, top);
		announce(
			`${direction === "right" ? likeLabel : nopeLabel}. ${positionText(next)}`,
		);
		if (haptics) void haptic("light");
		if (sound && performance.now() - lastSoundRef.current > SOUND_THROTTLE_MS) {
			lastSoundRef.current = performance.now();
			swoosh();
		}
		focusTopSoon();

		const finish = (animation: AnimationPlaybackControls) => {
			// Undo stopped this exit and took the card over.
			if (!card.animation.includes(animation)) return;
			setExits((current) => current.filter((exit) => exit.index !== top));
			card.animation = [];
			card.x.set(0);
			card.y.set(0);
			card.opacity.set(1);
			card.grab.set(1);
		};

		if (reducedMotion) {
			const fadeOut = animate(card.opacity, 0, fade);
			card.animation = [fadeOut];
			fadeOut.then(() => finish(fadeOut));
			return;
		}

		// Exit along the release vector; a button fling gets a brisk default push.
		const vx = Math.abs(velocity.x) > 50 ? velocity.x : sign * 1400;
		const targetX = sign * w * EXIT_DISTANCE;
		const travel = Math.abs(targetX - card.x.get());
		const slope = clamp(velocity.y / Math.max(Math.abs(vx), 1), -0.6, 0.6);
		const targetY = card.y.get() + slope * travel;

		const moveX = animate(card.x, targetX, {
			...flingSpring,
			velocity: vx,
			restDelta: 2,
		});
		const moveY = animate(card.y, targetY, {
			...flingSpring,
			velocity: velocity.y,
			restDelta: 2,
		});
		card.animation = [moveX, moveY];
		moveX.then(() => finish(moveX));
	};

	const undo = () => {
		const last = historyRef.current.at(-1);
		if (!last) return;
		historyRef.current = historyRef.current.slice(0, -1);
		setCanUndo(historyRef.current.length > 0);

		const card = cardMotion(last.index);
		const flying = card.animation.length > 0;
		stopAll(card);
		setExits((current) => current.filter((exit) => exit.index !== last.index));
		progress.set(0);
		lean.set(0);
		commitIndex(last.index);
		onUndo?.(last.index);
		announce(`Undone. ${positionText(last.index)}`);
		if (haptics) void haptic("soft");
		focusTopSoon();

		if (reducedMotion) {
			card.x.set(0);
			card.y.set(0);
			card.grab.set(1);
			if (!flying) card.opacity.set(0);
			card.animation = [animate(card.opacity, 1, fade)];
			return;
		}

		// Retarget a card that is still flying out from where it is; otherwise
		// it re-enters from the side it left.
		if (!flying) {
			card.x.set(signOf(last.direction) * width.get() * EXIT_DISTANCE);
			card.y.set(-width.get() * 0.08);
			card.grab.set(1);
		}
		card.opacity.set(1);
		card.animation = [
			animate(card.x, 0, undoSpring),
			animate(card.y, 0, undoSpring),
		];
	};

	const jumpTo = (next: number) => {
		if (next === indexRef.current) return;
		historyRef.current = [];
		setCanUndo(false);
		commitIndex(next);
		announce(positionText(next));
		focusTopSoon();
	};

	useImperativeHandle(ref, () => ({
		swipe: (direction) => swipe(direction),
		undo,
	}));

	const handleKeyDown = (event: KeyboardEvent<HTMLDivElement>) => {
		onKeyDown?.(event);
		if (event.defaultPrevented) return;
		if (event.altKey || event.ctrlKey || event.metaKey) return;
		const target = event.target as HTMLElement;
		// Leave arrows alone inside text fields a card might contain.
		if (target.closest("input, textarea, select, [contenteditable=true]"))
			return;

		switch (event.key) {
			case "ArrowLeft":
				event.preventDefault();
				swipe("left");
				break;
			case "ArrowRight":
				event.preventDefault();
				swipe("right");
				break;
			case "Backspace":
				if (!canUndo) return;
				event.preventDefault();
				undo();
				break;
			case "Home":
				event.preventDefault();
				jumpTo(0);
				break;
			case "End":
				event.preventDefault();
				jumpTo(Math.max(0, count - 1));
				break;
		}
	};

	// --- Dragging -----------------------------------------------------------

	const dragRef = useRef<{
		pointerId: number;
		cardIndex: number;
		startX: number;
		startY: number;
		originX: number;
		originY: number;
		scale: number;
		active: boolean;
		samples: { t: number; x: number; y: number }[];
	} | null>(null);

	const onCardPointerDown = (
		event: ReactPointerEvent<HTMLDivElement>,
		cardIndex: number,
	) => {
		if (event.button !== 0 || dragRef.current) return;
		const element = event.currentTarget;
		const rect = element.getBoundingClientRect();
		// Under CSS zoom or a scaled parent, client pixels differ from local ones.
		const scale = rect.width / (element.offsetWidth || rect.width) || 1;
		const card = cardMotion(cardIndex);
		dragRef.current = {
			pointerId: event.pointerId,
			cardIndex,
			startX: event.clientX,
			startY: event.clientY,
			originX: card.x.get(),
			originY: card.y.get(),
			scale,
			active: false,
			samples: [],
		};
		card.grab.set(event.clientY - rect.top < rect.height / 2 ? 1 : -1);
	};

	useEffect(() => {
		const write = (card: CardMotion) => {
			const signed = clamp(card.x.get() / (width.get() * threshold), -1, 1);
			lean.set(signed);
			progress.set(Math.abs(signed));
		};

		const onMove = (event: PointerEvent) => {
			const drag = dragRef.current;
			if (!drag || event.pointerId !== drag.pointerId) return;
			const dx = (event.clientX - drag.startX) / drag.scale;
			const dy = (event.clientY - drag.startY) / drag.scale;
			if (!drag.active) {
				if (Math.hypot(dx, dy) < DRAG_SLOP) return;
				drag.active = true;
				// Take over whatever the card was doing (a snap back, say) from where it is.
				const card = cardMotion(drag.cardIndex);
				stopAll(card);
				drag.originX = card.x.get();
				drag.originY = card.y.get();
				document.getSelection()?.removeAllRanges();
			}
			const card = cardMotion(drag.cardIndex);
			card.x.set(drag.originX + dx);
			card.y.set(drag.originY + dy * 0.5);
			write(card);
			const now = performance.now();
			drag.samples.push({ t: now, x: event.clientX, y: event.clientY });
			while (
				drag.samples.length > 2 &&
				now - drag.samples[0].t > VELOCITY_WINDOW_MS
			) {
				drag.samples.shift();
			}
		};

		const onUp = (event: PointerEvent) => {
			const drag = dragRef.current;
			if (!drag || event.pointerId !== drag.pointerId) return;
			dragRef.current = null;
			if (!drag.active) return;

			const card = cardMotion(drag.cardIndex);
			const now = performance.now();
			const recent = drag.samples.filter(
				(s) => now - s.t <= VELOCITY_WINDOW_MS,
			);
			let vx = 0;
			let vy = 0;
			if (event.type === "pointerup" && recent.length >= 2) {
				const first = recent[0];
				const last = recent[recent.length - 1];
				const dt = Math.max(last.t - first.t, 1) / 1000;
				vx = (last.x - first.x) / dt / drag.scale;
				vy = (last.y - first.y) / dt / drag.scale;
			}

			const x = card.x.get();
			const distance = Math.abs(x) / width.get();
			const flick =
				Math.abs(vx) > FLICK_VELOCITY && Math.sign(vx) === Math.sign(x);
			if (
				event.type === "pointerup" &&
				drag.cardIndex === indexRef.current &&
				(distance >= threshold || flick) &&
				x !== 0
			) {
				swipeRef.current(x > 0 ? "right" : "left", { x: vx, y: vy });
				return;
			}

			// Under the threshold: settle back with no overshoot, the stack following.
			stopAll(card);
			const snapX = animate(card.x, 0, {
				...(reducedMotion ? fade : snapSpring),
				velocity: vx,
				onUpdate: () => {
					if (drag.cardIndex === indexRef.current) write(card);
				},
			});
			const snapY = animate(card.y, 0, reducedMotion ? fade : snapSpring);
			card.animation = [snapX, snapY];
			snapX.then(() => {
				if (card.animation.includes(snapX)) card.animation = [];
			});
		};

		window.addEventListener("pointermove", onMove);
		window.addEventListener("pointerup", onUp);
		window.addEventListener("pointercancel", onUp);
		return () => {
			window.removeEventListener("pointermove", onMove);
			window.removeEventListener("pointerup", onUp);
			window.removeEventListener("pointercancel", onUp);
		};
	}, [cardMotion, lean, progress, reducedMotion, threshold, width]);

	// The window listeners outlive renders; they call the latest swipe.
	const swipeRef = useRef(swipe);
	swipeRef.current = swipe;

	// --- Layers -------------------------------------------------------------

	const exiting = new Set(exits.map((exit) => exit.index));
	const stack: number[] = [];
	for (let depth = 0; depth <= visible && count > 0; depth += 1) {
		const cardIndex = loop ? (index + depth) % count : index + depth;
		if (!loop && cardIndex >= count) break;
		if (stack.includes(cardIndex) || exiting.has(cardIndex)) continue;
		stack.push(cardIndex);
	}
	const isEmpty = count === 0 || index >= count;
	// One keyed list, so a card keeps its DOM node as it goes from top to exit.
	const layers = [
		...stack.map((cardIndex, depth) => ({ cardIndex, depth })),
		...exits.map((exit) => ({ cardIndex: exit.index, depth: -1 })),
	];

	return (
		<div
			ref={rootRef}
			role="region"
			aria-roledescription="carousel"
			aria-label={label}
			tabIndex={-1}
			data-slot="swipe-cards"
			data-empty={isEmpty ? "" : undefined}
			onKeyDown={handleKeyDown}
			className={cn("flex flex-col items-center gap-7 outline-none", className)}
			{...props}
		>
			<div
				ref={deckRef}
				data-slot="swipe-cards-deck"
				// The cards behind peek out below the deck; keep that space clear.
				style={{ marginBottom: STACK_OFFSET * (visible - 1) }}
				className={cn("relative aspect-[3/4] w-72 max-w-full", deckClassName)}
			>
				{isEmpty ? (
					<motion.div
						data-slot="swipe-cards-empty"
						initial={{ opacity: 0, scale: reducedMotion ? 1 : 0.96 }}
						animate={{ opacity: 1, scale: 1 }}
						transition={{ duration: 0.24, ease: "easeOut", delay: 0.12 }}
						className="absolute inset-0 grid place-items-center rounded-[1.75rem] bg-muted/50 p-6 text-center text-muted-foreground text-sm ring-1 ring-border ring-inset"
					>
						{empty ?? (
							<div className="flex flex-col items-center gap-3">
								<LayersIcon
									className="size-6 text-muted-foreground/60"
									strokeWidth={1.5}
									aria-hidden
								/>
								<p>You're all caught up</p>
							</div>
						)}
					</motion.div>
				) : null}

				{layers.map(({ cardIndex, depth }) => (
					<SwipeCardsLayer
						key={cardIndex}
						card={cardMotion(cardIndex)}
						cardIndex={cardIndex}
						count={count}
						depth={depth}
						visible={visible}
						progress={progress}
						width={width}
						threshold={threshold}
						reducedMotion={reducedMotion}
						likeLabel={likeLabel}
						nopeLabel={nopeLabel}
						onPointerDown={depth === 0 ? onCardPointerDown : undefined}
					>
						{cards[cardIndex]}
					</SwipeCardsLayer>
				))}
			</div>

			{controls ? (
				<SwipeCardsControls
					lean={lean}
					reducedMotion={reducedMotion}
					likeLabel={likeLabel}
					nopeLabel={nopeLabel}
					canSwipe={!isEmpty}
					canUndo={canUndo}
					onSwipe={(direction) => swipe(direction)}
					onUndo={undo}
				/>
			) : null}

			<span aria-live="polite" aria-atomic="true" className="sr-only">
				{announcement}
			</span>
		</div>
	);
}

interface SwipeCardsLayerProps {
	card: CardMotion;
	cardIndex: number;
	count: number;
	/** 0 is the top card, -1 a card flying out. */
	depth: number;
	visible: number;
	progress: MotionValue<number>;
	width: MotionValue<number>;
	threshold: number;
	reducedMotion: boolean;
	likeLabel: string;
	nopeLabel: string;
	onPointerDown?: (
		event: ReactPointerEvent<HTMLDivElement>,
		cardIndex: number,
	) => void;
	children: ReactNode;
}

// White in both themes: it sits on the card's photo, not on the page.
const stamp =
	"pointer-events-none absolute top-4 flex h-9 items-center gap-1.5 rounded-full bg-white pr-3.5 pl-3 font-semibold text-neutral-950 text-sm shadow-black/20 shadow-lg";

function SwipeCardsLayer({
	card,
	cardIndex,
	count,
	depth,
	visible,
	progress,
	width,
	threshold,
	reducedMotion,
	likeLabel,
	nopeLabel,
	onPointerDown,
	children,
}: SwipeCardsLayerProps) {
	const isTop = depth === 0;
	const isExiting = depth < 0;
	const restDepth = Math.max(depth, 0);

	/** Animated resting depth; the live drag progress is subtracted from it. */
	const base = useMotionValue(restDepth);
	const behind = useMotionValue(restDepth >= 1 ? 1 : 0);
	const reduced = useMotionValue(reducedMotion ? 1 : 0);
	const previousDepth = useRef(restDepth);

	useLayoutEffect(() => {
		reduced.set(reducedMotion ? 1 : 0);
	}, [reduced, reducedMotion]);

	useLayoutEffect(() => {
		const from = previousDepth.current;
		previousDepth.current = restDepth;
		if (from === restDepth) return;
		// Continue from where the drag left this card, then settle into the new slot.
		if (from >= 1 && behind.get() === 1) base.set(base.get() - progress.get());
		behind.set(restDepth >= 1 ? 1 : 0);
		if (reducedMotion) {
			base.set(restDepth);
			return;
		}
		const animation = animate(base, restDepth, stackSpring);
		return () => animation.stop();
	}, [restDepth, base, behind, progress, reducedMotion]);

	const level = useTransform(() =>
		Math.max(0, base.get() - (behind.get() === 1 ? progress.get() : 0)),
	);
	const scale = useTransform(() => 1 - STACK_SCALE * level.get());
	const y = useTransform(() => card.y.get() + STACK_OFFSET * level.get());
	const rotate = useTransform(() => {
		if (reduced.get() === 1) return 0;
		const w = width.get();
		return clamp(
			(card.x.get() / w) * 16 * card.grab.get(),
			-MAX_ROTATE,
			MAX_ROTATE,
		);
	});
	const opacity = useTransform(() => {
		const w = width.get();
		const away = Math.abs(card.x.get()) / w;
		const exitFade = clamp((EXIT_DISTANCE - away) / 0.45, 0, 1);
		const stackFade = clamp(visible - level.get(), 0, 1);
		return Math.min(card.opacity.get(), exitFade, stackFade);
	});
	// Cards further back sink into the page colour, and clear as they rise.
	const veil = useTransform(() => 1 - STACK_VEIL ** level.get());
	const likeOpacity = useTransform(() =>
		clamp(card.x.get() / (width.get() * threshold), 0, 1),
	);
	const nopeOpacity = useTransform(() =>
		clamp(-card.x.get() / (width.get() * threshold), 0, 1),
	);
	const likeScale = useTransform(() =>
		reduced.get() === 1 ? 1 : 0.8 + 0.2 * likeOpacity.get(),
	);
	const nopeScale = useTransform(() =>
		reduced.get() === 1 ? 1 : 0.8 + 0.2 * nopeOpacity.get(),
	);

	return (
		<motion.div
			data-slot="swipe-cards-layer"
			data-top={isTop ? "" : undefined}
			data-exiting={isExiting ? "" : undefined}
			data-index={cardIndex}
			role="group"
			aria-roledescription="slide"
			aria-label={`${cardIndex + 1} of ${count}`}
			aria-hidden={isTop ? undefined : true}
			inert={!isTop}
			tabIndex={isTop ? 0 : -1}
			onPointerDown={
				isTop ? (event) => onPointerDown?.(event, cardIndex) : undefined
			}
			onDragStart={(event) => event.preventDefault()}
			style={{
				x: card.x,
				y,
				rotate,
				scale,
				opacity,
				zIndex: isExiting ? 100 : 50 - depth,
				transformOrigin: "50% 100%",
			}}
			className={cn(
				"absolute inset-0 select-none rounded-[1.75rem] outline-none transition-shadow duration-200 [-webkit-tap-highlight-color:transparent] [-webkit-touch-callout:none]",
				"focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2 focus-visible:ring-offset-background",
				isTop
					? "cursor-grab touch-pan-y shadow-[0_1px_2px_rgb(0_0_0/0.08),0_16px_32px_-12px_rgb(0_0_0/0.28)] active:cursor-grabbing active:shadow-[0_2px_4px_rgb(0_0_0/0.08),0_28px_48px_-16px_rgb(0_0_0/0.36)]"
					: "pointer-events-none shadow-[0_1px_2px_rgb(0_0_0/0.06),0_8px_16px_-8px_rgb(0_0_0/0.16)]",
			)}
		>
			{children}
			<motion.span
				aria-hidden
				data-slot="swipe-cards-veil"
				style={{ opacity: veil }}
				className="pointer-events-none absolute inset-0 rounded-[inherit] bg-background"
			/>
			<motion.span
				aria-hidden
				data-slot="swipe-cards-stamp"
				data-direction="right"
				style={{ opacity: likeOpacity, scale: likeScale }}
				className={cn(stamp, "left-4 origin-top-left")}
			>
				<HeartIcon className="size-4 fill-rose-500 text-rose-500" />
				{likeLabel}
			</motion.span>
			<motion.span
				aria-hidden
				data-slot="swipe-cards-stamp"
				data-direction="left"
				style={{ opacity: nopeOpacity, scale: nopeScale }}
				className={cn(stamp, "right-4 origin-top-right")}
			>
				<XIcon className="size-4" strokeWidth={2.75} />
				{nopeLabel}
			</motion.span>
		</motion.div>
	);
}

interface SwipeCardsControlsProps {
	lean: MotionValue<number>;
	reducedMotion: boolean;
	likeLabel: string;
	nopeLabel: string;
	canSwipe: boolean;
	canUndo: boolean;
	onSwipe: (direction: SwipeDirection) => void;
	onUndo: () => void;
}

const controlButton =
	"relative grid cursor-pointer place-items-center rounded-full outline-none transition-[color,background-color] duration-150 [-webkit-tap-highlight-color:transparent] focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2 focus-visible:ring-offset-background disabled:cursor-not-allowed";

const swipeButton =
	"size-14 bg-background text-foreground shadow-[0_1px_2px_rgb(0_0_0/0.06),0_6px_16px_-6px_rgb(0_0_0/0.14)] ring-1 ring-border hover:bg-muted disabled:text-muted-foreground/40 disabled:shadow-none disabled:hover:bg-background dark:bg-muted/50 dark:disabled:hover:bg-muted/50";

/** Filled copy of a button's face, revealed as the card is dragged towards it. */
const buttonFill =
	"pointer-events-none absolute inset-0 grid place-items-center rounded-full";

function SwipeCardsControls({
	lean,
	reducedMotion,
	likeLabel,
	nopeLabel,
	canSwipe,
	canUndo,
	onSwipe,
	onUndo,
}: SwipeCardsControlsProps) {
	// The button on the side you're dragging towards swells and fills in. Sprung,
	// so it lets go smoothly when the card leaves instead of snapping back.
	const smoothLean = useSpring(lean, leanSpring);
	const nopeFill = useTransform(() => clamp(-smoothLean.get(), 0, 1));
	const likeFill = useTransform(() => clamp(smoothLean.get(), 0, 1));
	const nopeScale = useTransform(() => 1 + 0.1 * nopeFill.get());
	const likeScale = useTransform(() => 1 + 0.1 * likeFill.get());
	const press = reducedMotion ? undefined : { scale: 0.94 };

	return (
		<div
			data-slot="swipe-cards-controls"
			className="flex items-center justify-center gap-5"
		>
			<motion.button
				type="button"
				aria-label={nopeLabel}
				aria-keyshortcuts="ArrowLeft"
				disabled={!canSwipe}
				onClick={() => onSwipe("left")}
				style={{ scale: reducedMotion ? 1 : nopeScale }}
				whileTap={press}
				data-slot="swipe-cards-nope"
				className={cn(controlButton, swipeButton)}
			>
				<XIcon className="size-5.5" strokeWidth={2.25} aria-hidden />
				<motion.span
					aria-hidden
					style={{ opacity: nopeFill }}
					className={cn(buttonFill, "bg-foreground text-background")}
				>
					<XIcon className="size-5.5" strokeWidth={2.25} />
				</motion.span>
			</motion.button>
			<motion.button
				type="button"
				aria-label="Undo"
				aria-keyshortcuts="Backspace"
				disabled={!canUndo}
				onClick={onUndo}
				whileTap={press}
				data-slot="swipe-cards-undo"
				className={cn(
					controlButton,
					"size-10 text-muted-foreground hover:bg-muted hover:text-foreground disabled:text-muted-foreground/40 disabled:hover:bg-transparent",
				)}
			>
				<Undo2Icon className="size-4.5" strokeWidth={2} aria-hidden />
			</motion.button>
			<motion.button
				type="button"
				aria-label={likeLabel}
				aria-keyshortcuts="ArrowRight"
				disabled={!canSwipe}
				onClick={() => onSwipe("right")}
				style={{ scale: reducedMotion ? 1 : likeScale }}
				whileTap={press}
				data-slot="swipe-cards-like"
				className={cn(
					controlButton,
					swipeButton,
					"text-rose-500 dark:text-rose-400",
				)}
			>
				<HeartIcon className="size-5.5 fill-current" aria-hidden />
				<motion.span
					aria-hidden
					style={{ opacity: likeFill }}
					className={cn(buttonFill, "bg-rose-500 text-white")}
				>
					<HeartIcon className="size-5.5 fill-current" />
				</motion.span>
			</motion.button>
		</div>
	);
}

export interface SwipeCardProps extends ComponentProps<"div"> {}

/** A card surface for `SwipeCards`: rounded, clipped, themed. Put an image and text inside. */
export function SwipeCard({ className, ...props }: SwipeCardProps) {
	return (
		<div
			data-slot="swipe-card"
			className={cn(
				"relative size-full overflow-hidden rounded-[1.75rem] bg-card text-card-foreground",
				// A hairline drawn over the content, so photos get a crisp edge.
				"after:pointer-events-none after:absolute after:inset-0 after:rounded-[inherit] after:ring-1 after:ring-black/10 after:ring-inset dark:after:ring-white/15",
				className,
			)}
			{...props}
		/>
	);
}

SwipeCards.Card = SwipeCard;
