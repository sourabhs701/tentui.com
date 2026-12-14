"use client";

import NumberFlow from "@number-flow/react";
import { useTiks } from "@rexa-developer/tiks/react";
import { SmilePlusIcon } from "lucide-react";
import {
	AnimatePresence,
	animate,
	motion,
	useMotionValue,
	useReducedMotionConfig,
	type Variants,
} from "motion/react";
import {
	type FocusEvent,
	type HTMLAttributes,
	type KeyboardEvent,
	type MouseEvent,
	type PointerEvent,
	type ReactNode,
	useCallback,
	useEffect,
	useId,
	useLayoutEffect,
	useRef,
	useState,
} from "react";
import { useWebHaptics } from "web-haptics/react";

import { cn } from "@/lib/utils";

export interface ReactionOption {
	/** The emoji itself, also used as the reaction's id. */
	emoji: string;
	/** Accessible name, for example "Thumbs up". */
	label: string;
}

export interface ReactionCount {
	emoji: string;
	/** How many other people reacted with this emoji. The current user's reaction comes from `value` and is added on top. */
	count: number;
	/** Accessible name, for emoji that aren't in `options` or `moreOptions`. */
	label?: string;
}

export const DEFAULT_REACTIONS: ReactionOption[] = [
	{ emoji: "👍", label: "Thumbs up" },
	{ emoji: "❤️", label: "Heart" },
	{ emoji: "😂", label: "Laughing" },
	{ emoji: "😮", label: "Surprised" },
	{ emoji: "😢", label: "Sad" },
	{ emoji: "🔥", label: "Fire" },
];

export const DEFAULT_MORE_REACTIONS: ReactionOption[] = [
	{ emoji: "🎉", label: "Party popper" },
	{ emoji: "🙏", label: "Folded hands" },
	{ emoji: "👀", label: "Eyes" },
	{ emoji: "🚀", label: "Rocket" },
	{ emoji: "💯", label: "Hundred points" },
	{ emoji: "✅", label: "Check mark" },
	{ emoji: "👏", label: "Clapping hands" },
	{ emoji: "🤔", label: "Thinking" },
	{ emoji: "😍", label: "Heart eyes" },
	{ emoji: "🙌", label: "Raised hands" },
	{ emoji: "💡", label: "Light bulb" },
	{ emoji: "😅", label: "Sweat smile" },
];

/** The pop's flight: quick, with a slight overshoot as it lands. */
const FLIGHT_SPRING = { type: "spring", stiffness: 420, damping: 22 } as const;
/** The bar blooming out of the item. */
const BLOOM_SPRING = { type: "spring", stiffness: 520, damping: 32 } as const;
/** Stack reflow and the "more" panel opening. */
const LAYOUT_SPRING = { type: "spring", stiffness: 420, damping: 36 } as const;
/** The emoji pops up in place before it flies. */
const POP = { duration: 0.1, ease: [0.23, 1, 0.32, 1] } as const;
const EXIT = { duration: 0.15, ease: [0.23, 1, 0.32, 1] } as const;
/** Reduced motion: every change is a short colour and opacity fade. */
const FADE = { duration: 0.12, ease: "easeOut" } as const;

/** How long a press must be held to open the bar. */
const LONG_PRESS_MS = 420;
/** Pointer travel that turns a press into a scroll or drag instead. */
const LONG_PRESS_SLOP = 10;
/** Screen readers hear one summary per burst of quick changes. */
const ANNOUNCE_DELAY_MS = 600;
/** Emoji font sizes in the bar and in the stack; the flight scales between them. */
const BAR_EMOJI_PX = 22;
const STACK_EMOJI_PX = 13;
/** Colour emoji fonts first, so no platform falls back to a monochrome glyph. */
const EMOJI_FONT =
	"[font-family:'Apple_Color_Emoji','Segoe_UI_Emoji','Noto_Color_Emoji',sans-serif]";
/** Columns in the "more" picker, for arrow-key navigation. */
const MORE_COLUMNS = 6;
/** Keeps the bar this far from the viewport edges. */
const VIEWPORT_MARGIN = 8;

const DISC_VARIANTS: Variants = {
	enter: { opacity: 0, scale: 0.6 },
	hidden: { opacity: 0, scale: 1.25, transition: { duration: 0 } },
	shown: { opacity: 1, scale: 1, transition: FLIGHT_SPRING },
	exit: { opacity: 0, scale: 0.6, transition: EXIT },
};

const REDUCED_DISC_VARIANTS: Variants = {
	enter: { opacity: 0 },
	hidden: { opacity: 0, transition: { duration: 0 } },
	shown: { opacity: 1, transition: FADE },
	exit: { opacity: 0, transition: FADE },
};

type Point = { x: number; y: number };

type Flight = {
	/** "in" flies from the bar to the stack, "out" from the stack back to the bar. */
	direction: "in" | "out";
	from: Point;
	/** Changes on every retarget, so the flyer re-runs from where it is. */
	key: number;
};

export interface ReactionBarProps
	extends Omit<
		HTMLAttributes<HTMLDivElement>,
		"children" | "onChange" | "defaultValue"
	> {
	/** The item people react to: a message, comment or card. Long-press it, or focus it and press Enter or Space, to open the bar. */
	children: ReactNode;
	/** Counts from other people. The current user's picks in `value` add one each. */
	reactions?: ReactionCount[];
	/** Controlled emoji the current user has reacted with. */
	value?: string[];
	/** Initial reactions when uncontrolled. */
	defaultValue?: string[];
	/** Called with the user's next set of reactions, immediately (optimistic). */
	onChange?: (value: string[]) => void;
	/**
	 * Called after each toggle. Return a promise to save the reaction: if it
	 * rejects, the toggle is reverted and announced.
	 */
	// biome-ignore lint/suspicious/noConfusingVoidType: plain handlers return void; saves return a promise.
	onReact?: (emoji: string, reacted: boolean) => void | Promise<unknown>;
	/** Emoji shown in the bar. Defaults to six common reactions. */
	options?: ReactionOption[];
	/** Extra emoji behind the "more" button. Pass `false` to hide it. */
	moreOptions?: ReactionOption[] | false;
	/** Emoji shown in the corner stack before the rest collapse into "+N". */
	maxVisible?: number;
	/** Controlled open state of the bar. */
	open?: boolean;
	/** Initial open state when uncontrolled. */
	defaultOpen?: boolean;
	onOpenChange?: (open: boolean) => void;
	/** Which corner the bar blooms from and the stack sits on. Use `start` for incoming chat bubbles. */
	align?: "start" | "end";
	/** Accessible name of the item, for example "Message from Maya". */
	label?: string;
	/** Blocks reacting while keeping the counts readable. */
	disabled?: boolean;
	/** Selection tick on pick and a lighter tick on un-react, on supported devices. */
	haptics?: boolean;
	/** Soft pop sound on pick. Off by default. */
	sound?: boolean;
	/** Classes for the focusable element that wraps `children`. */
	itemClassName?: string;
}

function toggleIn(list: string[], emoji: string, on: boolean) {
	const without = list.filter((item) => item !== emoji);
	return on ? [...without, emoji] : without;
}

/** Centre of `element` in the root's local, unscaled coordinates. */
function centerIn(root: HTMLElement, element: Element): Point {
	const rootRect = root.getBoundingClientRect();
	const rect = element.getBoundingClientRect();
	// Undo any zoom or scale on an ancestor, so the flyer lands in CSS pixels.
	const scale = root.offsetWidth > 0 ? rootRect.width / root.offsetWidth : 1;
	return {
		x: (rect.left + rect.width / 2 - rootRect.left) / scale,
		y: (rect.top + rect.height / 2 - rootRect.top) / scale,
	};
}

function plural(count: number) {
	return count === 1 ? "1 reaction" : `${count} reactions`;
}

function Flyer({
	emoji,
	flight,
	resolveTarget,
	onLand,
}: {
	emoji: string;
	flight: Flight;
	resolveTarget: (
		emoji: string,
		direction: Flight["direction"],
	) => Point | null;
	onLand: (emoji: string, key: number) => void;
}) {
	const x = useMotionValue(flight.from.x);
	const y = useMotionValue(flight.from.y);
	const scale = useMotionValue(
		flight.direction === "in" ? 1 : STACK_EMOJI_PX / BAR_EMOJI_PX,
	);
	const opacity = useMotionValue(1);

	// biome-ignore lint/correctness/useExhaustiveDependencies: a new key retargets the flight from its current position.
	useLayoutEffect(() => {
		const key = flight.key;
		const target = resolveTarget(emoji, flight.direction);
		const rest = flight.direction === "in" ? STACK_EMOJI_PX / BAR_EMOJI_PX : 1;
		if (!target) {
			// Nowhere to return to (the picker is closed): fade out where it is.
			const fade = animate(opacity, 0, EXIT);
			fade.then(() => onLand(emoji, key));
			return () => fade.stop();
		}
		opacity.set(1);
		let cancelled = false;
		const controls: { stop: () => void }[] = [];
		// Pop in place first, then spring to the target with the slight overshoot.
		const pop = animate(scale, 1.35, POP);
		controls.push(pop);
		pop.then(() => {
			if (cancelled) return;
			const moves = [
				animate(x, target.x, FLIGHT_SPRING),
				animate(y, target.y, FLIGHT_SPRING),
				animate(scale, rest, FLIGHT_SPRING),
			];
			controls.push(...moves);
			Promise.all(moves).then(() => {
				if (!cancelled) onLand(emoji, key);
			});
		});
		return () => {
			cancelled = true;
			for (const control of controls) control.stop();
		};
	}, [flight.key]);

	return (
		<motion.span
			aria-hidden
			data-slot="reaction-bar-flyer"
			className={cn(
				"pointer-events-none absolute top-0 left-0 z-30 -mt-4 -ml-4 flex size-8 select-none items-center justify-center leading-none",
				EMOJI_FONT,
			)}
			style={{ x, y, scale, opacity, fontSize: BAR_EMOJI_PX }}
		>
			{emoji}
		</motion.span>
	);
}

export function ReactionBar({
	children,
	reactions = [],
	value: valueProp,
	defaultValue = [],
	onChange,
	onReact,
	options = DEFAULT_REACTIONS,
	moreOptions = DEFAULT_MORE_REACTIONS,
	maxVisible = 3,
	open: openProp,
	defaultOpen = false,
	onOpenChange,
	align = "end",
	label,
	disabled = false,
	haptics = true,
	sound = false,
	className,
	itemClassName,
	onKeyDown,
	...props
}: ReactionBarProps) {
	const [internalValue, setInternalValue] = useState(defaultValue);
	const [internalOpen, setInternalOpen] = useState(defaultOpen);
	const value = valueProp ?? internalValue;
	const open = !disabled && (openProp ?? internalOpen);

	const reducedMotion = useReducedMotionConfig() ?? false;
	const { trigger: haptic } = useWebHaptics();
	const { pop, click } = useTiks({ respectReducedMotion: false });

	const [moreOpen, setMoreOpen] = useState(false);
	const [activeIndex, setActiveIndex] = useState(0);
	const [pressing, setPressing] = useState(false);
	const [flights, setFlights] = useState<Record<string, Flight>>({});
	const [announcement, setAnnouncement] = useState("");
	const [shift, setShift] = useState(0);

	const id = useId();
	const hintId = `${id}-hint`;
	const moreId = `${id}-more`;

	const rootRef = useRef<HTMLDivElement>(null);
	const itemRef = useRef<HTMLDivElement>(null);
	const positionerRef = useRef<HTMLDivElement>(null);
	const optionRefs = useRef<(HTMLButtonElement | null)[]>([]);
	const moreButtonRef = useRef<HTMLButtonElement>(null);
	const moreCellRefs = useRef(new Map<string, HTMLButtonElement>());
	const discRefs = useRef(new Map<string, HTMLSpanElement>());
	const valueRef = useRef(value);
	const flightKeyRef = useRef(0);
	const pressRef = useRef<{ x: number; y: number; timer: number } | null>(null);
	const longPressedRef = useRef(false);
	/** Emoji to focus once the bar mounts, or null to leave focus alone. */
	const focusOnOpenRef = useRef<number | null>(null);
	const announceTimerRef = useRef<number | undefined>(undefined);
	const mountedRef = useRef(true);

	valueRef.current = value;

	useEffect(() => {
		mountedRef.current = true;
		return () => {
			mountedRef.current = false;
			window.clearTimeout(announceTimerRef.current);
			if (pressRef.current) window.clearTimeout(pressRef.current.timer);
		};
	}, []);

	const labels = new Map<string, string>();
	for (const reaction of reactions) {
		if (reaction.label) labels.set(reaction.emoji, reaction.label);
	}
	for (const option of [...(moreOptions || []), ...options]) {
		labels.set(option.emoji, option.label);
	}
	const labelOf = (emoji: string) => labels.get(emoji) ?? emoji;

	const others = new Map<string, number>();
	for (const reaction of reactions) {
		others.set(
			reaction.emoji,
			(others.get(reaction.emoji) ?? 0) + Math.max(0, reaction.count),
		);
	}
	const countOf = (emoji: string) =>
		(others.get(emoji) ?? 0) + (value.includes(emoji) ? 1 : 0);

	// The user's newest pick leads the stack, so a fresh reaction always lands
	// somewhere visible. Everyone else's follow by count.
	const mine = [...value].reverse();
	const theirs = [...others.keys()]
		.filter((emoji) => !value.includes(emoji) && countOf(emoji) > 0)
		.sort((a, b) => countOf(b) - countOf(a));
	const stack = [...mine, ...theirs];
	const visible = stack.slice(0, Math.max(1, maxVisible));
	const hidden = stack.length - visible.length;
	const total = stack.reduce((sum, emoji) => sum + countOf(emoji), 0);
	const summary =
		stack.length === 0
			? "No reactions"
			: `Reactions: ${stack
					.map((emoji) => `${labelOf(emoji)} ${countOf(emoji)}`)
					.join(", ")}`;

	const toolbarSize = options.length + (moreOptions ? 1 : 0);

	const setOpen = useCallback(
		(next: boolean) => {
			if (openProp === undefined) setInternalOpen(next);
			onOpenChange?.(next);
			if (!next) setMoreOpen(false);
		},
		[onOpenChange, openProp],
	);

	const announce = (message: string) => {
		window.clearTimeout(announceTimerRef.current);
		announceTimerRef.current = window.setTimeout(() => {
			if (mountedRef.current) setAnnouncement(message);
		}, ANNOUNCE_DELAY_MS);
	};

	const commit = (next: string[]) => {
		valueRef.current = next;
		if (valueProp === undefined) setInternalValue(next);
		onChange?.(next);
	};

	const resolveTarget = useCallback(
		(emoji: string, direction: Flight["direction"]) => {
			const root = rootRef.current;
			if (!root) return null;
			const target =
				direction === "in"
					? discRefs.current.get(emoji)
					: (optionRefs.current[
							options.findIndex((option) => option.emoji === emoji)
						] ?? moreCellRefs.current.get(emoji));
			return target ? centerIn(root, target) : null;
		},
		[options],
	);

	const land = useCallback((emoji: string, key: number) => {
		setFlights((current) => {
			if (current[emoji]?.key !== key) return current;
			const { [emoji]: _, ...rest } = current;
			return rest;
		});
	}, []);

	function toggle(emoji: string, source: HTMLElement | null) {
		if (disabled) return;
		const wasOn = valueRef.current.includes(emoji);
		const on = !wasOn;
		const root = rootRef.current;

		if (!reducedMotion && root) {
			// Picks fly from the pressed emoji; removals fly from their stack disc
			// back to the bar. A flight already under way retargets from where it is.
			const origin = on ? source : (discRefs.current.get(emoji) ?? source);
			if (origin) {
				const from = centerIn(root, origin);
				flightKeyRef.current += 1;
				const key = flightKeyRef.current;
				setFlights((current) => ({
					...current,
					[emoji]: {
						direction: on ? "in" : "out",
						from: current[emoji]?.from ?? from,
						key,
					},
				}));
			}
		}

		commit(toggleIn(valueRef.current, emoji, on));

		if (haptics) void haptic(on ? "selection" : "light");
		if (sound) {
			if (on) pop();
			else click();
		}

		const name = labelOf(emoji);
		const count = (others.get(emoji) ?? 0) + (on ? 1 : 0);
		announce(
			on
				? `Reacted with ${name}. ${name}, ${plural(count)}.`
				: `Removed your ${name} reaction. ${name}, ${plural(count)}.`,
		);

		const result = onReact?.(emoji, on);
		if (result && typeof result.then === "function") {
			result.then(undefined, () => {
				if (!mountedRef.current) return;
				// Only revert if nothing has toggled this emoji since.
				if (valueRef.current.includes(emoji) !== on) return;
				commit(toggleIn(valueRef.current, emoji, wasOn));
				announce(`Couldn't save your ${name} reaction.`);
			});
		}
	}

	function openBar(focus: boolean) {
		if (disabled) return;
		const selected = Math.max(
			0,
			options.findIndex((option) => valueRef.current.includes(option.emoji)),
		);
		focusOnOpenRef.current = focus ? selected : null;
		setActiveIndex(selected);
		setOpen(true);
	}

	function closeBar(returnFocus: boolean) {
		setOpen(false);
		if (returnFocus) itemRef.current?.focus({ preventScroll: true });
	}

	// Focus the bar once it mounts, and keep it inside the viewport.
	useLayoutEffect(() => {
		if (!open) {
			setShift(0);
			return;
		}
		const positioner = positionerRef.current;
		if (positioner) {
			positioner.style.transform = "";
			const rect = positioner.getBoundingClientRect();
			const room = document.documentElement.clientWidth - VIEWPORT_MARGIN;
			if (rect.left < VIEWPORT_MARGIN) setShift(VIEWPORT_MARGIN - rect.left);
			else if (rect.right > room) setShift(room - rect.right);
			else setShift(0);
		}
		const focusIndex = focusOnOpenRef.current;
		if (focusIndex !== null) {
			focusOnOpenRef.current = null;
			optionRefs.current[focusIndex]?.focus({ preventScroll: true });
		}
	}, [open]);

	// Close on a press anywhere outside the component.
	useEffect(() => {
		if (!open) return;
		const onPointerDown = (event: globalThis.PointerEvent) => {
			if (!rootRef.current?.contains(event.target as Node)) setOpen(false);
		};
		document.addEventListener("pointerdown", onPointerDown);
		return () => document.removeEventListener("pointerdown", onPointerDown);
	}, [open, setOpen]);

	function cancelPress() {
		if (pressRef.current) window.clearTimeout(pressRef.current.timer);
		pressRef.current = null;
		setPressing(false);
	}

	function handleItemPointerDown(event: PointerEvent<HTMLDivElement>) {
		longPressedRef.current = false;
		if (disabled || event.button !== 0) return;
		if (open) {
			// A tap on the item dismisses the bar, like iMessage.
			setOpen(false);
			return;
		}
		const timer = window.setTimeout(() => {
			pressRef.current = null;
			longPressedRef.current = true;
			setPressing(false);
			if (haptics) void haptic("soft");
			openBar(true);
		}, LONG_PRESS_MS);
		pressRef.current = { x: event.clientX, y: event.clientY, timer };
		setPressing(true);
	}

	function handleItemPointerMove(event: PointerEvent<HTMLDivElement>) {
		const press = pressRef.current;
		if (!press) return;
		if (
			Math.hypot(event.clientX - press.x, event.clientY - press.y) >
			LONG_PRESS_SLOP
		) {
			cancelPress();
		}
	}

	function handleItemClickCapture(event: MouseEvent<HTMLDivElement>) {
		// The release that ends a long-press must not also click a link inside.
		if (!longPressedRef.current) return;
		longPressedRef.current = false;
		event.preventDefault();
		event.stopPropagation();
	}

	function handleItemKeyDown(event: KeyboardEvent<HTMLDivElement>) {
		if (event.target !== event.currentTarget || disabled) return;
		if (event.key === "Enter" || event.key === " ") {
			event.preventDefault();
			if (open) closeBar(false);
			else openBar(true);
		}
	}

	function focusOption(index: number) {
		const next = (index + toolbarSize) % toolbarSize;
		setActiveIndex(next);
		const target =
			next < options.length ? optionRefs.current[next] : moreButtonRef.current;
		target?.focus({ preventScroll: true });
	}

	function handleToolbarKeyDown(event: KeyboardEvent<HTMLDivElement>) {
		const keys: Record<string, number> = {
			ArrowRight: activeIndex + 1,
			ArrowLeft: activeIndex - 1,
			Home: 0,
			End: toolbarSize - 1,
		};
		const next = keys[event.key];
		if (next === undefined) return;
		event.preventDefault();
		focusOption(next);
	}

	function handleMoreKeyDown(event: KeyboardEvent<HTMLDivElement>) {
		if (!moreOptions) return;
		const cells = moreOptions
			.map((option) => moreCellRefs.current.get(option.emoji))
			.filter((cell): cell is HTMLButtonElement => Boolean(cell));
		const index = cells.indexOf(document.activeElement as HTMLButtonElement);
		if (index === -1) return;
		const steps: Record<string, number> = {
			ArrowRight: 1,
			ArrowLeft: -1,
			ArrowDown: MORE_COLUMNS,
			ArrowUp: -MORE_COLUMNS,
		};
		let next: number | undefined;
		if (event.key in steps) next = index + (steps[event.key] ?? 0);
		else if (event.key === "Home") next = 0;
		else if (event.key === "End") next = cells.length - 1;
		if (next === undefined) return;
		event.preventDefault();
		cells[Math.min(cells.length - 1, Math.max(0, next))]?.focus({
			preventScroll: true,
		});
	}

	function handleRootKeyDown(event: KeyboardEvent<HTMLDivElement>) {
		onKeyDown?.(event);
		if (event.defaultPrevented || event.key !== "Escape" || !open) return;
		event.preventDefault();
		if (moreOpen) {
			setMoreOpen(false);
			moreButtonRef.current?.focus({ preventScroll: true });
		} else {
			closeBar(true);
		}
	}

	function handleRootBlur(event: FocusEvent<HTMLDivElement>) {
		const next = event.relatedTarget as Node | null;
		if (open && next && !event.currentTarget.contains(next)) setOpen(false);
	}

	function toggleMore() {
		setMoreOpen((current) => {
			const next = !current;
			if (next && moreOptions) {
				const first = moreOptions[0]?.emoji;
				requestAnimationFrame(() => {
					if (first)
						moreCellRefs.current.get(first)?.focus({ preventScroll: true });
				});
			}
			return next;
		});
	}

	const side = align === "end" ? "right-0" : "left-0";
	const origin = align === "end" ? "100% 100%" : "0% 100%";

	return (
		<div
			ref={rootRef}
			data-slot="reaction-bar"
			data-open={open ? "" : undefined}
			data-disabled={disabled ? "" : undefined}
			{...props}
			onKeyDown={handleRootKeyDown}
			onBlur={handleRootBlur}
			className={cn("relative isolate", className)}
		>
			<div
				ref={itemRef}
				data-slot="reaction-bar-item"
				data-pressing={pressing ? "" : undefined}
				tabIndex={disabled ? -1 : 0}
				role="group"
				aria-label={label}
				aria-describedby={hintId}
				aria-disabled={disabled || undefined}
				onPointerDown={handleItemPointerDown}
				onPointerMove={handleItemPointerMove}
				onPointerUp={cancelPress}
				onPointerCancel={cancelPress}
				onPointerLeave={cancelPress}
				onClickCapture={handleItemClickCapture}
				onContextMenu={(event) => {
					// Keep the native touch menu from fighting the long-press.
					if (pressRef.current || longPressedRef.current)
						event.preventDefault();
				}}
				onKeyDown={handleItemKeyDown}
				className={cn(
					"rounded-2xl outline-none [-webkit-tap-highlight-color:transparent] [-webkit-touch-callout:none] focus-visible:ring-2 focus-visible:ring-ring/60 focus-visible:ring-offset-2 focus-visible:ring-offset-background",
					// The hold charges the item down; release springs it back.
					"transition-[scale] duration-200 ease-out data-[pressing]:scale-[0.97] data-[pressing]:duration-[420ms] motion-reduce:transition-none motion-reduce:data-[pressing]:scale-100",
					!disabled && "cursor-default select-none",
					itemClassName,
				)}
			>
				{children}
			</div>
			<span id={hintId} className="sr-only">
				{disabled
					? summary
					: `${summary}. Press Enter to react, or long-press.`}
			</span>

			<div
				ref={positionerRef}
				className={cn("absolute bottom-full z-20 mb-2", side)}
				style={shift ? { transform: `translateX(${shift}px)` } : undefined}
			>
				<AnimatePresence>
					{open ? (
						<motion.div
							key="bar"
							data-slot="reaction-bar-bar"
							className="flex flex-col-reverse overflow-hidden rounded-[22px] border border-border/80 bg-popover text-popover-foreground shadow-black/10 shadow-xl dark:shadow-black/40"
							style={{ transformOrigin: origin }}
							initial={
								reducedMotion
									? { opacity: 0 }
									: { opacity: 0, scale: 0.5, y: 10 }
							}
							animate={{ opacity: 1, scale: 1, y: 0 }}
							exit={
								reducedMotion
									? { opacity: 0, transition: FADE }
									: { opacity: 0, scale: 0.9, y: 4, transition: EXIT }
							}
							transition={reducedMotion ? FADE : BLOOM_SPRING}
						>
							<div
								role="toolbar"
								aria-label={label ? `React to ${label}` : "Reactions"}
								aria-orientation="horizontal"
								onKeyDown={handleToolbarKeyDown}
								className="flex items-center gap-0.5 p-1"
							>
								{options.map((option, index) => {
									const pressed = value.includes(option.emoji);
									const count = countOf(option.emoji);
									return (
										<motion.button
											key={option.emoji}
											ref={(node) => {
												optionRefs.current[index] = node;
											}}
											type="button"
											data-slot="reaction-bar-option"
											data-emoji={option.emoji}
											tabIndex={index === activeIndex ? 0 : -1}
											aria-pressed={pressed}
											aria-label={`${option.label}, ${plural(count)}`}
											onFocus={() => setActiveIndex(index)}
											onClick={(event) =>
												toggle(option.emoji, event.currentTarget)
											}
											initial={
												reducedMotion ? false : { opacity: 0, scale: 0.4, y: 6 }
											}
											animate={{ opacity: 1, scale: 1, y: 0 }}
											transition={
												reducedMotion
													? FADE
													: { ...BLOOM_SPRING, delay: 0.03 + index * 0.025 }
											}
											className={cn(
												"group/option relative flex size-10 shrink-0 cursor-pointer select-none items-center justify-center rounded-full outline-none [-webkit-tap-highlight-color:transparent]",
												"transition-[background-color,box-shadow] duration-150 ease-out focus-visible:ring-2 focus-visible:ring-ring/60",
												"[@media(hover:hover)_and_(pointer:fine)]:hover:bg-muted",
												pressed &&
													"bg-primary/10 ring-1 ring-primary/20 dark:bg-primary/15 [@media(hover:hover)_and_(pointer:fine)]:hover:bg-primary/15",
											)}
										>
											<span
												aria-hidden
												className={cn(
													EMOJI_FONT,
													"leading-none transition-[scale] duration-150 ease-out group-active/option:scale-90 motion-reduce:transition-none [@media(hover:hover)_and_(pointer:fine)]:group-hover/option:scale-[1.15] [@media(hover:hover)_and_(pointer:fine)]:group-active/option:scale-90",
												)}
												style={{ fontSize: BAR_EMOJI_PX }}
											>
												{option.emoji}
											</span>
											<span
												aria-hidden
												className={cn(
													"pointer-events-none absolute -right-0.5 -bottom-0.5 min-w-4 rounded-full px-1 text-center font-semibold text-[9.5px] tabular-nums leading-[14px] ring-2 ring-popover transition-[opacity,background-color,color] duration-150",
													count > 0 ? "opacity-100" : "opacity-0",
													pressed
														? "bg-primary text-primary-foreground"
														: "bg-muted text-muted-foreground",
												)}
											>
												{count}
											</span>
										</motion.button>
									);
								})}
								{moreOptions ? (
									<motion.button
										ref={moreButtonRef}
										type="button"
										data-slot="reaction-bar-more"
										tabIndex={activeIndex === options.length ? 0 : -1}
										aria-label="More reactions"
										aria-expanded={moreOpen}
										aria-controls={moreId}
										onFocus={() => setActiveIndex(options.length)}
										onClick={toggleMore}
										initial={
											reducedMotion ? false : { opacity: 0, scale: 0.4, y: 6 }
										}
										animate={{ opacity: 1, scale: 1, y: 0 }}
										transition={
											reducedMotion
												? FADE
												: {
														...BLOOM_SPRING,
														delay: 0.03 + options.length * 0.025,
													}
										}
										className={cn(
											"flex size-10 shrink-0 cursor-pointer items-center justify-center rounded-full text-muted-foreground outline-none transition-[background-color,color,scale] duration-150 ease-out [-webkit-tap-highlight-color:transparent] focus-visible:ring-2 focus-visible:ring-ring/60 active:scale-90 [@media(hover:hover)_and_(pointer:fine)]:hover:bg-muted [@media(hover:hover)_and_(pointer:fine)]:hover:text-foreground",
											moreOpen && "bg-muted text-foreground",
										)}
									>
										<SmilePlusIcon aria-hidden className="size-5" />
									</motion.button>
								) : null}
							</div>

							<AnimatePresence initial={false}>
								{moreOptions && moreOpen ? (
									<motion.div
										key="more"
										id={moreId}
										role="group"
										aria-label="More reactions"
										onKeyDown={handleMoreKeyDown}
										className="overflow-hidden"
										initial={
											reducedMotion ? { opacity: 0 } : { height: 0, opacity: 0 }
										}
										animate={{ height: "auto", opacity: 1 }}
										exit={
											reducedMotion
												? { opacity: 0, transition: FADE }
												: { height: 0, opacity: 0, transition: EXIT }
										}
										transition={reducedMotion ? FADE : LAYOUT_SPRING}
									>
										<div className="grid grid-cols-6 gap-0.5 border-border/70 border-b p-1">
											{moreOptions.map((option) => {
												const pressed = value.includes(option.emoji);
												return (
													<button
														key={option.emoji}
														ref={(node) => {
															if (node)
																moreCellRefs.current.set(option.emoji, node);
															else moreCellRefs.current.delete(option.emoji);
														}}
														type="button"
														data-slot="reaction-bar-more-option"
														aria-pressed={pressed}
														aria-label={`${option.label}, ${plural(countOf(option.emoji))}`}
														onClick={(event) => {
															toggle(option.emoji, event.currentTarget);
															setMoreOpen(false);
															moreButtonRef.current?.focus({
																preventScroll: true,
															});
														}}
														className={cn(
															"flex size-10 cursor-pointer select-none items-center justify-center rounded-full text-xl leading-none outline-none transition-[background-color,scale] duration-150 ease-out [-webkit-tap-highlight-color:transparent] focus-visible:ring-2 focus-visible:ring-ring/60 active:scale-90 [@media(hover:hover)_and_(pointer:fine)]:hover:bg-muted",
															pressed && "bg-primary/10 ring-1 ring-primary/20",
														)}
													>
														<span aria-hidden className={EMOJI_FONT}>
															{option.emoji}
														</span>
													</button>
												);
											})}
										</div>
									</motion.div>
								) : null}
							</AnimatePresence>
						</motion.div>
					) : null}
				</AnimatePresence>
			</div>

			{stack.length > 0 ? (
				<StackShell
					disabled={disabled}
					open={open}
					summary={summary}
					onOpen={() => (open ? closeBar(true) : openBar(true))}
					className={cn(
						"absolute -bottom-3.5 z-10",
						align === "end" ? "right-3" : "left-3",
					)}
				>
					<span className="flex items-center -space-x-1.5">
						<AnimatePresence initial={false} mode="popLayout">
							{visible.map((emoji) => {
								const isMine = value.includes(emoji);
								const landing = flights[emoji]?.direction === "in";
								return (
									<motion.span
										key={emoji}
										ref={(node: HTMLSpanElement | null) => {
											if (node) discRefs.current.set(emoji, node);
											else discRefs.current.delete(emoji);
										}}
										layout={reducedMotion ? false : "position"}
										data-slot="reaction-bar-disc"
										data-mine={isMine ? "" : undefined}
										variants={
											reducedMotion ? REDUCED_DISC_VARIANTS : DISC_VARIANTS
										}
										initial="enter"
										animate={landing ? "hidden" : "shown"}
										exit="exit"
										transition={LAYOUT_SPRING}
										className={cn(
											"relative flex size-6 items-center justify-center rounded-full bg-muted leading-none ring-2 ring-card",
											EMOJI_FONT,
											isMine && "bg-primary/15 dark:bg-primary/25",
										)}
										style={{ fontSize: STACK_EMOJI_PX }}
									>
										{emoji}
									</motion.span>
								);
							})}
						</AnimatePresence>
						{hidden > 0 ? (
							<motion.span
								layout={reducedMotion ? false : "position"}
								transition={LAYOUT_SPRING}
								className="relative flex h-6 min-w-6 items-center justify-center rounded-full bg-muted px-1 font-semibold text-[10px] text-muted-foreground tabular-nums ring-2 ring-card"
							>
								+{hidden}
							</motion.span>
						) : null}
					</span>
					<NumberFlow
						value={total}
						className="pr-1.5 pl-1 font-medium text-foreground/80 text-xs tabular-nums"
					/>
				</StackShell>
			) : null}

			<span className="sr-only" aria-live="polite" aria-atomic>
				{announcement}
			</span>

			{Object.entries(flights).map(([emoji, flight]) => (
				<Flyer
					key={emoji}
					emoji={emoji}
					flight={flight}
					resolveTarget={resolveTarget}
					onLand={land}
				/>
			))}
		</div>
	);
}

function StackShell({
	disabled,
	open,
	summary,
	onOpen,
	className,
	children,
}: {
	disabled: boolean;
	open: boolean;
	summary: string;
	onOpen: () => void;
	className?: string;
	children: ReactNode;
}) {
	const shell = cn(
		"flex h-7 items-center rounded-full border border-border/80 bg-card p-0.5 shadow-black/5 shadow-sm",
		className,
	);
	if (disabled) {
		return (
			<span
				role="img"
				aria-label={summary}
				data-slot="reaction-bar-stack"
				className={cn(shell, "opacity-80")}
			>
				{children}
			</span>
		);
	}
	return (
		<button
			type="button"
			data-slot="reaction-bar-stack"
			aria-label={`${summary}. ${open ? "Close" : "Open"} reactions`}
			aria-expanded={open}
			onClick={onOpen}
			className={cn(
				shell,
				"cursor-pointer outline-none transition-[scale,background-color] duration-150 ease-out [-webkit-tap-highlight-color:transparent] focus-visible:ring-2 focus-visible:ring-ring/60 active:scale-95 [@media(hover:hover)_and_(pointer:fine)]:hover:bg-muted",
			)}
		>
			{children}
		</button>
	);
}

export default ReactionBar;
