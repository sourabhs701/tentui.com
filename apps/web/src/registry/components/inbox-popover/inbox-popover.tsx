"use client";

import { Popover } from "@base-ui/react/popover";
import NumberFlow from "@number-flow/react";
import { useTiks } from "@rexa-developer/tiks/react";
import {
	BellIcon,
	BellOffIcon,
	CheckIcon,
	MailIcon,
	XIcon,
} from "lucide-react";
import {
	AnimatePresence,
	animate,
	type MotionValue,
	motion,
	type Transition,
	useMotionValue,
	usePresence,
	useReducedMotionConfig,
	useTransform,
} from "motion/react";
import {
	type ComponentProps,
	createContext,
	type KeyboardEvent,
	type PointerEvent,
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
import { useWebHaptics } from "web-haptics/react";
import { cn } from "@/lib/utils";

/** Snappy, critically damped spring for the popup and every card move. */
const SPRING = { type: "spring", stiffness: 400, damping: 40 } as const;
/** Reduced motion: no travel, just a short fade or an instant jump. */
const FADE = { duration: 0.12, ease: "easeOut" } as const;
const INSTANT = { duration: 0 } as const;

/** Px each card behind the front one peeks out below it. */
const PEEK = 10;
/** How much smaller each card behind the front one is drawn. */
const SCALE_STEP = 0.05;
/** Px between cards once the stack fans out. */
const GAP = 8;
/** Height of the "Show all" row under a stack with hidden cards. */
const MORE_ROW = 32;
/** Height used until a card has been measured, and by skeletons. */
const ESTIMATED_HEIGHT = 72;
const EMPTY_HEIGHT = 128;
/** Seconds between cards as they arrive with the popup. */
const STAGGER = 0.04;

/** Px a press must travel before it becomes a swipe. */
const SWIPE_SLOP = 8;
/** Fraction of the card width that commits a swipe. */
const SWIPE_COMMIT = 0.4;
/** Release speed, in px/s, that commits a swipe at any distance. */
const FLING_VELOCITY = 450;

export interface InboxAction {
	label: string;
	onSelect: (item: InboxItem) => void;
	/** Remove the notification once the action runs. */
	dismiss?: boolean;
}

export interface InboxItem {
	id: string;
	title: string;
	/** Full text. Collapsed cards clamp it to one line. */
	body?: string;
	/** Display label for when it happened, e.g. `"2m"` or `"Yesterday"`. */
	time?: string;
	/** Machine-readable time for the `<time>` element, e.g. an ISO string. */
	dateTime?: string;
	read?: boolean;
	/** Avatar or icon, drawn in a 32px circle. */
	icon?: ReactNode;
	/** Buttons shown when the card is expanded. */
	actions?: InboxAction[];
}

export type DismissReason = "swipe" | "button" | "keyboard" | "action";

interface InboxContextValue {
	open: boolean;
	items: InboxItem[];
	unread: number;
	loading: boolean;
	reducedMotion: boolean;
	/** Bumped whenever new notifications arrive, so the bell can ring. */
	arrivals: number;
	dismiss: (id: string, reason: DismissReason) => void;
	setRead: (id: string, read: boolean) => void;
	markAllRead: () => void;
	openItem: (id: string) => void;
	tick: () => void;
}

const InboxContext = createContext<InboxContextValue | null>(null);

function useInbox() {
	const context = useContext(InboxContext);
	if (!context) {
		throw new Error(
			"InboxPopover parts must be rendered inside <InboxPopover>.",
		);
	}
	return context;
}

export interface InboxPopoverProps {
	/** Controlled notifications, newest first. Update them from the callbacks. */
	items?: InboxItem[];
	/** Initial notifications when uncontrolled, newest first. */
	defaultItems?: InboxItem[];
	/** Called when a card is dismissed by swipe, button, Delete key, or action. */
	onDismiss?: (id: string, reason: DismissReason) => void;
	/** Called when a card is marked read or unread, including by opening it. */
	onReadChange?: (id: string, read: boolean) => void;
	/** Called when a card is expanded. */
	onItemOpen?: (id: string) => void;
	/** Controlled open state. */
	open?: boolean;
	/** Initial open state when uncontrolled. */
	defaultOpen?: boolean;
	/** Called with Base UI's change details, e.g. `reason: "outside-press"`. */
	onOpenChange?: (
		open: boolean,
		details: Popover.Root.ChangeEventDetails,
	) => void;
	/** Show skeleton cards while notifications load. */
	loading?: boolean;
	/** Light haptic tick on expand, swipe, and dismiss, on supported devices. */
	haptics?: boolean;
	/** Play a short chime when new notifications arrive. Off by default. */
	sound?: boolean;
	children?: ReactNode;
}

export function InboxPopover({
	items: itemsProp,
	defaultItems,
	onDismiss,
	onReadChange,
	onItemOpen,
	open: openProp,
	defaultOpen = false,
	onOpenChange,
	loading = false,
	haptics = true,
	sound = false,
	children,
}: InboxPopoverProps) {
	const [internalItems, setInternalItems] = useState(defaultItems ?? []);
	const [internalOpen, setInternalOpen] = useState(defaultOpen);
	const items = itemsProp ?? internalItems;
	const open = openProp ?? internalOpen;
	const controlled = itemsProp !== undefined;

	const reducedMotion = useReducedMotionConfig() ?? false;
	const { trigger: haptic } = useWebHaptics();
	const { notify } = useTiks({ respectReducedMotion: false });

	const [announcement, setAnnouncement] = useState("");
	const [arrivals, setArrivals] = useState(0);
	const seenRef = useRef<Set<string> | null>(null);

	const unread = items.filter((item) => !item.read).length;

	const tick = useCallback(() => {
		if (haptics) void haptic("light");
	}, [haptic, haptics]);

	// New ids at the top of the list ring the bell and are announced. The first
	// render only records what is already there.
	useEffect(() => {
		const seen = seenRef.current;
		seenRef.current = new Set(items.map((item) => item.id));
		if (!seen) return;
		const added = items.filter((item) => !seen.has(item.id));
		if (added.length === 0) return;
		setArrivals((count) => count + 1);
		setAnnouncement(
			added.length === 1
				? `New notification: ${added[0]?.title}`
				: `${added.length} new notifications`,
		);
		if (sound) notify();
	}, [items, notify, sound]);

	const update = (fn: (list: InboxItem[]) => InboxItem[]) => {
		if (!controlled) setInternalItems(fn);
	};

	const setRead = (id: string, read: boolean) => {
		const item = items.find((entry) => entry.id === id);
		if (!item || Boolean(item.read) === read) return;
		update((list) =>
			list.map((entry) => (entry.id === id ? { ...entry, read } : entry)),
		);
		onReadChange?.(id, read);
		setAnnouncement(`${item.title} marked as ${read ? "read" : "unread"}`);
	};

	const value: InboxContextValue = {
		open,
		items,
		unread,
		loading,
		reducedMotion,
		arrivals,
		tick,
		setRead,
		dismiss: (id, reason) => {
			const item = items.find((entry) => entry.id === id);
			if (!item) return;
			update((list) => list.filter((entry) => entry.id !== id));
			onDismiss?.(id, reason);
			tick();
			setAnnouncement(`Dismissed ${item.title}`);
		},
		markAllRead: () => {
			const ids = items.filter((item) => !item.read).map((item) => item.id);
			if (ids.length === 0) return;
			update((list) => list.map((entry) => ({ ...entry, read: true })));
			for (const id of ids) onReadChange?.(id, true);
			setAnnouncement("All notifications marked as read");
		},
		openItem: (id) => {
			onItemOpen?.(id);
			setRead(id, true);
			tick();
		},
	};

	return (
		<InboxContext.Provider value={value}>
			<Popover.Root
				open={open}
				onOpenChange={(next, details) => {
					onOpenChange?.(next, details);
					if (details.isCanceled) return;
					if (openProp === undefined) setInternalOpen(next);
				}}
			>
				{children}
			</Popover.Root>
			<span aria-live="polite" aria-atomic="true" className="sr-only">
				{announcement}
			</span>
		</InboxContext.Provider>
	);
}

export interface InboxPopoverTriggerProps
	extends Omit<ComponentProps<typeof Popover.Trigger>, "children"> {
	/** Base accessible name; the unread count is appended. */
	"aria-label"?: string;
	/** Replaces the bell icon. */
	children?: ReactNode;
}

/** A round bell button with an unread badge that rings when mail arrives. */
export function InboxPopoverTrigger({
	"aria-label": label = "Notifications",
	className,
	children,
	...props
}: InboxPopoverTriggerProps) {
	const { unread, arrivals, reducedMotion } = useInbox();
	const bellRef = useRef<HTMLSpanElement>(null);

	useEffect(() => {
		const bell = bellRef.current;
		if (!bell || arrivals === 0 || reducedMotion) return;
		const ring = animate(
			bell,
			{ rotate: [0, 16, -12, 8, -4, 0] },
			{ duration: 0.6, ease: "easeOut" },
		);
		return () => ring.stop();
	}, [arrivals, reducedMotion]);

	return (
		<Popover.Trigger
			data-slot="inbox-popover-trigger"
			aria-label={unread > 0 ? `${label}, ${unread} unread` : label}
			className={cn(
				"relative inline-grid size-10 shrink-0 cursor-pointer place-items-center rounded-full border border-border bg-background text-foreground shadow-xs outline-none transition-[background-color,scale] duration-150 ease-out [-webkit-tap-highlight-color:transparent]",
				"hover:bg-muted focus-visible:ring-3 focus-visible:ring-ring/50 active:scale-[0.96] data-popup-open:bg-muted",
				"[&_svg]:size-[18px]",
				className,
			)}
			{...props}
		>
			<span
				ref={bellRef}
				aria-hidden="true"
				className="grid origin-top place-items-center"
			>
				{children ?? <BellIcon />}
			</span>
			<AnimatePresence initial={false}>
				{unread > 0 ? (
					<motion.span
						key="badge"
						aria-hidden="true"
						data-slot="inbox-popover-badge"
						initial={{ scale: 0.6, opacity: 0 }}
						animate={{ scale: 1, opacity: 1 }}
						exit={{ scale: 0.6, opacity: 0 }}
						transition={reducedMotion ? FADE : SPRING}
						className="absolute -top-1 -right-1 flex h-[18px] min-w-[18px] items-center justify-center rounded-full bg-red-500 px-1 font-semibold text-[10.5px] text-white tabular-nums leading-none ring-2 ring-background"
					>
						{unread > 99 ? (
							"99+"
						) : (
							<NumberFlow
								value={unread}
								animated={!reducedMotion}
								respectMotionPreference={false}
							/>
						)}
					</motion.span>
				) : null}
			</AnimatePresence>
		</Popover.Trigger>
	);
}

type PositionerProps = ComponentProps<typeof Popover.Positioner>;

export interface InboxPopoverContentProps {
	/** Cards drawn in the collapsed stack; the rest are counted. */
	maxVisible?: number;
	/** `"stack"` fans out on hover or focus; `"list"` is always fanned. */
	layout?: "stack" | "list";
	/** Allow dismissing by swipe, button, and the Delete key. */
	dismissible?: boolean;
	/** Swipe cards sideways: left to dismiss, right to toggle read. */
	swipeable?: boolean;
	/** Heading of the popover, also its accessible name. */
	title?: ReactNode;
	/** Shown when there are no notifications. */
	emptyState?: ReactNode;
	side?: PositionerProps["side"];
	align?: PositionerProps["align"];
	/** Gap to the trigger, in px. */
	sideOffset?: number;
	/** Space kept from the viewport edge, in px. */
	collisionPadding?: number;
	className?: string;
}

/** The popover panel: heading, mark-all-read, and the card stack. */
export function InboxPopoverContent({
	maxVisible = 3,
	layout = "stack",
	dismissible = true,
	swipeable = true,
	title = "Notifications",
	emptyState,
	side = "bottom",
	align = "end",
	sideOffset = 8,
	collisionPadding = 8,
	className,
}: InboxPopoverContentProps) {
	const { open, unread, reducedMotion, markAllRead } = useInbox();
	const popupRef = useRef<HTMLDivElement>(null);
	const titleId = useId();

	return (
		<AnimatePresence>
			{/* Mounted only while open, so a close plays the exit and a reopen
			    mid-close reverses from wherever the spring is. */}
			{open ? (
				<Popover.Portal key="inbox-popover" keepMounted>
					<Popover.Positioner
						side={side}
						align={align}
						sideOffset={sideOffset}
						collisionPadding={collisionPadding}
						className="z-50 outline-none"
					>
						<Popover.Popup
							ref={popupRef}
							data-slot="inbox-popover-content"
							aria-labelledby={titleId}
							// Keyboard and pointer opens land on the first card; an
							// already-open mount (no interaction) leaves focus alone.
							initialFocus={(type) =>
								type
									? (popupRef.current?.querySelector<HTMLElement>(
											"[data-slot=inbox-popover-card-trigger]",
										) ?? true)
									: false
							}
							render={
								<motion.div
									initial={
										reducedMotion ? { opacity: 0 } : { opacity: 0, scale: 0.94 }
									}
									animate={{ opacity: 1, scale: 1 }}
									exit={
										reducedMotion ? { opacity: 0 } : { opacity: 0, scale: 0.96 }
									}
									transition={
										reducedMotion
											? FADE
											: { ...SPRING, opacity: { duration: 0.15 } }
									}
									style={{ transformOrigin: "var(--transform-origin)" }}
								/>
							}
							className={cn(
								"flex w-[min(22rem,calc(100vw-1rem))] flex-col overflow-hidden rounded-2xl border border-border/80 bg-popover text-popover-foreground shadow-[0_12px_40px_-12px_rgb(0_0_0/0.25),0_2px_6px_-2px_rgb(0_0_0/0.08)] outline-none dark:shadow-[0_16px_48px_-12px_rgb(0_0_0/0.7)]",
								className,
							)}
						>
							<div className="flex items-center justify-between gap-3 px-4 pt-3.5 pb-2">
								<div className="flex min-w-0 items-center gap-2">
									<Popover.Title
										id={titleId}
										className="truncate font-semibold text-sm tracking-tight"
									>
										{title}
									</Popover.Title>
									{unread > 0 ? (
										<span className="rounded-full bg-muted px-1.5 py-0.5 font-medium text-[11px] text-muted-foreground tabular-nums leading-none">
											{unread} new
										</span>
									) : null}
								</div>
								<button
									type="button"
									onClick={markAllRead}
									disabled={unread === 0}
									data-slot="inbox-popover-mark-all"
									className="-mr-1.5 cursor-pointer rounded-md px-1.5 py-1 font-medium text-muted-foreground text-xs outline-none transition-[color,opacity] duration-150 hover:text-foreground focus-visible:ring-2 focus-visible:ring-ring/50 disabled:cursor-default disabled:opacity-40 disabled:hover:text-muted-foreground"
								>
									Mark all read
								</button>
							</div>
							<InboxStack
								maxVisible={Math.max(1, Math.round(maxVisible))}
								layout={layout}
								dismissible={dismissible}
								swipeable={swipeable}
								emptyState={emptyState}
								popupRef={popupRef}
							/>
						</Popover.Popup>
					</Popover.Positioner>
				</Popover.Portal>
			) : null}
		</AnimatePresence>
	);
}

interface StackProps {
	maxVisible: number;
	layout: "stack" | "list";
	dismissible: boolean;
	swipeable: boolean;
	emptyState: ReactNode;
	popupRef: RefObject<HTMLDivElement | null>;
}

interface Slot {
	y: number;
	scale: number;
	height: number;
	opacity: number;
	/** Whether the card's text shows; cards tucked behind the front are blank. */
	face: boolean;
}

function InboxStack({
	maxVisible,
	layout,
	dismissible,
	swipeable,
	emptyState,
	popupRef,
}: StackProps) {
	const { items, loading, reducedMotion, dismiss } = useInbox();
	const [heights, setHeights] = useState<Record<string, number>>({});
	const [expandedId, setExpandedId] = useState<string | null>(null);
	const [hovered, setHovered] = useState(false);
	const [keyboardInside, setKeyboardInside] = useState(false);
	const [pinned, setPinned] = useState(false);
	/** Cards that arrive with the popup cascade in; later arrivals don't wait. */
	const [arriving, setArriving] = useState(true);
	/** The first layout jumps into place; after that every change springs. */
	const [primed, setPrimed] = useState(false);
	const viewportRef = useRef<HTMLDivElement>(null);

	useEffect(() => {
		const timer = setTimeout(() => setArriving(false), 400);
		const frame = requestAnimationFrame(() => setPrimed(true));
		return () => {
			clearTimeout(timer);
			cancelAnimationFrame(frame);
		};
	}, []);

	const expanded = items.some((item) => item.id === expandedId)
		? expandedId
		: null;
	const fanned =
		layout === "list" || hovered || keyboardInside || pinned || !!expanded;

	const measure = useCallback((id: string, height: number) => {
		setHeights((current) =>
			current[id] === height ? current : { ...current, [id]: height },
		);
	}, []);

	const heightOf = (id: string) => heights[id] ?? ESTIMATED_HEIGHT;
	const front = items[0] ? heightOf(items[0].id) : ESTIMATED_HEIGHT;
	const hidden = Math.max(0, items.length - maxVisible);

	const slots: Slot[] = [];
	let offset = 0;
	items.forEach((item, index) => {
		if (fanned) {
			slots.push({
				y: offset,
				scale: 1,
				height: heightOf(item.id),
				opacity: 1,
				face: true,
			});
			offset += heightOf(item.id) + GAP;
			return;
		}
		const depth = Math.min(index, maxVisible - 1);
		slots.push({
			y: depth * PEEK,
			scale: 1 - depth * SCALE_STEP,
			height: index === 0 ? front : Math.min(front, heightOf(item.id)),
			opacity: index < maxVisible ? 1 : 0,
			face: index === 0,
		});
	});

	const stackHeight = loading
		? ESTIMATED_HEIGHT + 2 * PEEK
		: items.length === 0
			? EMPTY_HEIGHT
			: fanned
				? offset - GAP
				: front + (Math.min(items.length, maxVisible) - 1) * PEEK;
	const showMore = !loading && !fanned && hidden > 0;
	const containerHeight = stackHeight + (showMore ? MORE_ROW : 0);

	const transition: Transition = !primed
		? INSTANT
		: reducedMotion
			? INSTANT
			: SPRING;
	const height = useMotionValue(containerHeight);
	useAnimateTo(height, containerHeight, transition);

	const focusCard = (id: string | undefined) => {
		const card = id
			? viewportRef.current?.querySelector<HTMLElement>(
					`[data-id="${CSS.escape(id)}"] [data-slot=inbox-popover-card-trigger]`,
				)
			: null;
		if (card) card.focus();
		else popupRef.current?.focus();
	};

	return (
		<div
			ref={viewportRef}
			data-slot="inbox-popover-viewport"
			data-fanned={fanned ? "" : undefined}
			onPointerEnter={(event) => {
				if (event.pointerType === "mouse") setHovered(true);
			}}
			onPointerLeave={(event) => {
				if (event.pointerType === "mouse") setHovered(false);
			}}
			onFocus={(event) => {
				if (event.target.matches(":focus-visible")) setKeyboardInside(true);
			}}
			onBlur={() => {
				// Checked a frame later: a dismissed card blurs before focus moves
				// on to the next one, and the stack shouldn't fold in between.
				requestAnimationFrame(() => {
					const viewport = viewportRef.current;
					if (!viewport?.contains(document.activeElement)) {
						setKeyboardInside(false);
					}
				});
			}}
			className="max-h-[min(26rem,calc(var(--available-height,100vh)-3.5rem))] overflow-y-auto overscroll-contain px-2 pb-2 [scrollbar-width:thin]"
		>
			<motion.div
				aria-busy={loading || undefined}
				className="relative"
				style={{ height }}
			>
				{loading ? (
					<SkeletonStack />
				) : items.length === 0 ? (
					<motion.div
						initial={{ opacity: 0 }}
						animate={{ opacity: 1 }}
						transition={FADE}
						data-slot="inbox-popover-empty"
						className="absolute inset-x-0 top-0 grid place-items-center text-center"
						style={{ height: EMPTY_HEIGHT }}
					>
						{emptyState ?? (
							<div className="flex flex-col items-center gap-2 text-muted-foreground">
								<span className="grid size-10 place-items-center rounded-full bg-muted">
									<BellOffIcon aria-hidden="true" className="size-[18px]" />
								</span>
								<p className="font-medium text-foreground text-sm">
									You're all caught up
								</p>
								<p className="text-xs">New notifications will show up here.</p>
							</div>
						)}
					</motion.div>
				) : (
					<div role="list" className="absolute inset-0">
						<AnimatePresence initial={false}>
							{items.map((item, index) => (
								<InboxCard
									key={item.id}
									item={item}
									index={index}
									slot={slots[index] as Slot}
									zIndex={items.length - index}
									transition={transition}
									delay={arriving ? index * STAGGER : 0}
									fanned={fanned}
									expanded={expanded === item.id}
									dismissible={dismissible}
									swipeable={swipeable}
									interactive={fanned || index === 0}
									onMeasure={measure}
									onToggle={() => {
										if (!fanned) {
											// A tap on the stack fans it first, so touch can reach every card.
											setPinned(true);
											return;
										}
										setExpandedId(expanded === item.id ? null : item.id);
									}}
									onDismiss={(reason) => {
										if (reason === "keyboard") {
											// Keep focus in the list: the next card takes its place.
											const next = items[index + 1] ?? items[index - 1];
											requestAnimationFrame(() => focusCard(next?.id));
										}
										dismiss(item.id, reason);
									}}
									onNavigate={(to) => {
										const target =
											to === "first"
												? 0
												: to === "last"
													? items.length - 1
													: Math.max(0, Math.min(index + to, items.length - 1));
										focusCard(items[target]?.id);
									}}
								/>
							))}
						</AnimatePresence>
					</div>
				)}
				<motion.button
					type="button"
					tabIndex={showMore ? 0 : -1}
					aria-hidden={!showMore || undefined}
					onClick={() => setPinned(true)}
					data-slot="inbox-popover-more"
					initial={false}
					animate={{ opacity: showMore ? 1 : 0 }}
					transition={reducedMotion ? FADE : { duration: 0.15 }}
					className={cn(
						"absolute inset-x-0 bottom-0 flex h-7 cursor-pointer items-center justify-center gap-1 rounded-lg font-medium text-muted-foreground text-xs outline-none transition-colors hover:text-foreground focus-visible:ring-2 focus-visible:ring-ring/50",
						!showMore && "pointer-events-none",
					)}
				>
					Show all
					<span className="rounded-full bg-muted px-1.5 py-0.5 text-[10.5px] tabular-nums leading-none">
						+{hidden}
					</span>
				</motion.button>
			</motion.div>
		</div>
	);
}

/** Springs (or jumps) a motion value to each new target. */
function useAnimateTo(
	value: MotionValue<number>,
	target: number,
	transition: Transition,
) {
	useLayoutEffect(() => {
		if (transition === INSTANT) value.jump(target);
		else animate(value, target, transition);
	}, [value, target, transition]);
}

interface CardProps {
	item: InboxItem;
	index: number;
	slot: Slot;
	zIndex: number;
	transition: Transition;
	delay: number;
	fanned: boolean;
	expanded: boolean;
	dismissible: boolean;
	swipeable: boolean;
	interactive: boolean;
	onMeasure: (id: string, height: number) => void;
	onToggle: () => void;
	onDismiss: (reason: DismissReason) => void;
	onNavigate: (to: number | "first" | "last") => void;
}

function InboxCard({
	item,
	slot,
	zIndex,
	transition,
	delay,
	fanned,
	expanded,
	dismissible,
	swipeable,
	interactive,
	onMeasure,
	onToggle,
	onDismiss,
	onNavigate,
}: CardProps) {
	const { reducedMotion, setRead, openItem, tick } = useInbox();
	const [isPresent, safeToRemove] = usePresence();
	const presentRef = useRef(isPresent);
	useLayoutEffect(() => {
		presentRef.current = isPresent;
	});
	const contentRef = useRef<HTMLDivElement>(null);
	const surfaceRef = useRef<HTMLDivElement>(null);
	const triggerId = useId();
	const regionId = useId();

	const y = useMotionValue(slot.y);
	const scale = useMotionValue(slot.scale);
	const height = useMotionValue(slot.height);
	const fade = useMotionValue(slot.opacity);
	/** 0 → 1 as the card arrives. */
	const entry = useMotionValue(0);
	const x = useMotionValue(0);
	const widthRef = useRef(320);

	useAnimateTo(y, slot.y, transition);
	useAnimateTo(scale, slot.scale, transition);
	useAnimateTo(height, slot.height, transition);
	useAnimateTo(fade, slot.opacity, reducedMotion ? FADE : transition);

	const opacity = useTransform(
		[fade, entry],
		([a, b]) => (a as number) * (b as number),
	);
	const lift = useTransform(entry, [0, 1], [reducedMotion ? 0 : -8, 0]);
	const top = useTransform(
		[y, lift],
		([a, b]) => (a as number) + (b as number),
	);
	// The swipe cue behind the card shows only once it actually moves.
	const cueOpacity = useTransform(x, (value) =>
		Math.min(1, Math.abs(value) / 24),
	);
	const readCue = useTransform(x, (value) => (value > 0 ? 1 : 0));
	const dismissCue = useTransform(x, (value) => (value < 0 ? 1 : 0));

	// Arrive: a short drop and fade, staggered when the popup opens. Only on
	// mount: the delay belongs to the moment the card appeared.
	// biome-ignore lint/correctness/useExhaustiveDependencies: runs once on mount
	useEffect(() => {
		const arrive = animate(
			entry,
			1,
			reducedMotion ? FADE : { ...SPRING, delay },
		);
		return () => arrive.stop();
	}, []);

	useLayoutEffect(() => {
		const node = contentRef.current;
		if (!node) return;
		onMeasure(item.id, node.offsetHeight);
		const observer = new ResizeObserver(() =>
			onMeasure(item.id, node.offsetHeight),
		);
		observer.observe(node);
		return () => observer.disconnect();
	}, [item.id, onMeasure]);

	// Leave: a fling carries on in its direction at release speed; anything
	// else (a button, a key, removal from outside) slides left and fades.
	const flingRef = useRef({ direction: -1, velocity: 0 });
	useEffect(() => {
		if (isPresent) return;
		const { direction, velocity } = flingRef.current;
		const away = direction * (widthRef.current + 32);
		const leaving = reducedMotion
			? [animate(fade, 0, FADE)]
			: [
					animate(x, away, { ...SPRING, stiffness: 320, velocity }),
					animate(fade, 0, { duration: 0.2, ease: "easeOut" }),
				];
		void Promise.all(leaving).then(safeToRemove);
		return () => {
			for (const animation of leaving) animation.stop();
		};
	}, [isPresent, safeToRemove, reducedMotion, fade, x]);

	const dragRef = useRef<{
		pointerId: number;
		startX: number;
		startY: number;
		locked: boolean;
	} | null>(null);
	const suppressClickRef = useRef(false);
	const [armed, setArmed] = useState<"read" | "dismiss" | null>(null);

	const canSwipe = swipeable && interactive && isPresent;
	const read = Boolean(item.read);

	const settle = (velocity = 0) => {
		animate(x, 0, reducedMotion ? FADE : { ...SPRING, velocity });
	};

	const onPointerDown = (event: PointerEvent<HTMLDivElement>) => {
		if (!canSwipe || dragRef.current || event.button !== 0) return;
		if (
			(event.target as HTMLElement).closest("[data-slot=inbox-popover-action]")
		)
			return;
		dragRef.current = {
			pointerId: event.pointerId,
			startX: event.clientX - x.get(),
			startY: event.clientY,
			locked: false,
		};
		widthRef.current = surfaceRef.current?.offsetWidth ?? widthRef.current;
	};

	const onPointerMove = (event: PointerEvent<HTMLDivElement>) => {
		const drag = dragRef.current;
		if (!drag || drag.pointerId !== event.pointerId) return;
		const dx = event.clientX - drag.startX;
		const dy = event.clientY - drag.startY;
		if (!drag.locked) {
			if (Math.abs(dy) > SWIPE_SLOP && Math.abs(dy) > Math.abs(dx)) {
				dragRef.current = null;
				return;
			}
			if (Math.abs(dx) < SWIPE_SLOP) return;
			drag.locked = true;
			try {
				event.currentTarget.setPointerCapture(event.pointerId);
			} catch {
				// The pointer already ended; the swipe still settles on release.
			}
		}
		// Without a dismiss, a left pull meets growing resistance instead.
		const next = dx < 0 && !dismissible ? rubberband(dx, widthRef.current) : dx;
		x.set(next);
		const past = Math.abs(next) >= widthRef.current * SWIPE_COMMIT;
		const intent = !past
			? null
			: next > 0
				? "read"
				: dismissible
					? "dismiss"
					: null;
		if (intent !== armed) {
			setArmed(intent);
			if (intent) tick();
		}
	};

	const onPointerUp = (event: PointerEvent<HTMLDivElement>) => {
		const drag = dragRef.current;
		if (!drag || drag.pointerId !== event.pointerId) return;
		dragRef.current = null;
		setArmed(null);
		if (!drag.locked) return;
		// Swallow the click that ends a swipe, but only that one: a touch swipe
		// often fires none, and the next real tap must still land.
		suppressClickRef.current = true;
		setTimeout(() => {
			suppressClickRef.current = false;
		}, 0);
		const offset = x.get();
		const velocity = x.getVelocity();
		const direction = Math.sign(offset);
		// Commit when far enough, or flung in the direction of travel.
		const flung =
			Math.sign(velocity) === direction && Math.abs(velocity) > FLING_VELOCITY;
		const commit = Math.abs(offset) >= widthRef.current * SWIPE_COMMIT || flung;
		if (commit && direction < 0 && dismissible) {
			flingRef.current = { direction: -1, velocity };
			onDismiss("swipe");
			// A controlled parent may keep the item; then the card comes back.
			requestAnimationFrame(() => {
				if (presentRef.current) settle(velocity);
			});
			return;
		}
		if (commit && direction > 0) {
			setRead(item.id, !read);
			tick();
		}
		settle(velocity);
	};

	const onPointerCancel = () => {
		if (!dragRef.current) return;
		dragRef.current = null;
		setArmed(null);
		settle();
	};

	const onKeyDown = (event: KeyboardEvent<HTMLButtonElement>) => {
		const keys: Record<string, number | "first" | "last"> = {
			ArrowDown: 1,
			ArrowUp: -1,
			Home: "first",
			End: "last",
		};
		const to = keys[event.key];
		if (to !== undefined) {
			event.preventDefault();
			onNavigate(to);
			return;
		}
		if ((event.key === "Delete" || event.key === "Backspace") && dismissible) {
			event.preventDefault();
			onDismiss("keyboard");
			return;
		}
		if (event.key === "r" || event.key === "R") {
			if (event.metaKey || event.ctrlKey || event.altKey) return;
			event.preventDefault();
			setRead(item.id, !read);
		}
	};

	return (
		<motion.div
			role="listitem"
			data-slot="inbox-popover-card"
			data-id={item.id}
			data-unread={read ? undefined : ""}
			data-expanded={expanded ? "" : undefined}
			// Tucked cards stay in the accessibility tree (activating one fans the
			// stack) but out of the tab order and out of the pointer's way.
			inert={!isPresent ? true : undefined}
			className={cn(
				"absolute inset-x-0 top-0 origin-bottom",
				!interactive && "pointer-events-none",
			)}
			style={{ y: top, scale, height, opacity, zIndex }}
		>
			{/* Swipe cues, revealed as the card slides off them. */}
			<motion.div
				aria-hidden="true"
				className="absolute inset-0 overflow-hidden rounded-xl bg-muted"
				style={{ opacity: cueOpacity }}
			>
				<motion.span
					className={cn(
						"absolute inset-y-0 left-0 flex items-center gap-1.5 pl-4 font-medium text-xs transition-colors duration-150",
						armed === "read"
							? "text-sky-600 dark:text-sky-400"
							: "text-muted-foreground",
					)}
					style={{ opacity: readCue }}
				>
					{read ? (
						<MailIcon className="size-4" />
					) : (
						<CheckIcon className="size-4" />
					)}
					{read ? "Unread" : "Read"}
				</motion.span>
				<motion.span
					className={cn(
						"absolute inset-y-0 right-0 flex items-center gap-1.5 pr-4 font-medium text-xs transition-colors duration-150",
						armed === "dismiss"
							? "text-red-600 dark:text-red-400"
							: "text-muted-foreground",
					)}
					style={{ opacity: dismissCue }}
				>
					Dismiss
					<XIcon className="size-4" />
				</motion.span>
			</motion.div>
			<motion.div
				ref={surfaceRef}
				data-slot="inbox-popover-card-surface"
				onPointerDown={onPointerDown}
				onPointerMove={onPointerMove}
				onPointerUp={onPointerUp}
				onPointerCancel={onPointerCancel}
				className={cn(
					"relative h-full touch-pan-y overflow-hidden rounded-xl border border-border/70 bg-card text-card-foreground shadow-[0_1px_2px_rgb(0_0_0/0.04),0_4px_12px_-6px_rgb(0_0_0/0.1)] dark:border-white/[0.08] dark:shadow-none",
					fanned ? "" : "select-none",
					// Cards tucked behind the front one are tinted, so the peeks read as depth.
					"after:pointer-events-none after:absolute after:inset-0 after:rounded-[inherit] after:bg-foreground/[0.045] after:opacity-0 after:transition-opacity after:duration-150 dark:after:bg-foreground/[0.06]",
					!slot.face && "after:opacity-100",
				)}
				style={{ x }}
			>
				<div
					ref={contentRef}
					className={cn(
						"transition-opacity duration-150 ease-out motion-reduce:transition-none",
						slot.face ? "opacity-100" : "opacity-0",
					)}
				>
					<button
						type="button"
						id={triggerId}
						data-slot="inbox-popover-card-trigger"
						aria-expanded={expanded}
						aria-controls={expanded ? regionId : undefined}
						tabIndex={interactive ? 0 : -1}
						onClick={() => {
							if (suppressClickRef.current) {
								suppressClickRef.current = false;
								return;
							}
							if (fanned && !expanded) openItem(item.id);
							onToggle();
						}}
						onKeyDown={onKeyDown}
						className="flex w-full cursor-pointer gap-3 rounded-xl p-3 text-left outline-none transition-colors duration-150 [-webkit-tap-highlight-color:transparent] focus-visible:bg-muted/60 focus-visible:ring-2 focus-visible:ring-ring/50 focus-visible:ring-inset"
					>
						<span
							aria-hidden="true"
							className="relative grid size-8 shrink-0 place-items-center overflow-hidden rounded-full bg-muted text-muted-foreground [&_img]:size-full [&_img]:object-cover [&_svg]:size-4"
						>
							{item.icon ?? <BellIcon />}
						</span>
						<span className="flex min-w-0 flex-1 flex-col gap-0.5">
							<span className="flex items-baseline gap-2">
								<span
									className={cn(
										"min-w-0 flex-1 truncate text-[13px] leading-5",
										read
											? "font-medium text-foreground/80"
											: "font-semibold text-foreground",
									)}
								>
									{item.title}
								</span>
								{item.time ? (
									<time
										dateTime={item.dateTime}
										className="shrink-0 text-[11px] text-muted-foreground tabular-nums"
									>
										{item.time}
									</time>
								) : null}
								<span
									className={cn(
										"size-2 shrink-0 self-center rounded-full bg-sky-500 transition-[opacity,scale] duration-200 ease-out",
										read ? "scale-50 opacity-0" : "opacity-100",
									)}
								/>
								<span className="sr-only">{read ? "" : ", unread"}</span>
							</span>
							{item.body ? (
								<span
									className={cn(
										"text-muted-foreground text-xs leading-[1.45]",
										!expanded && "line-clamp-1",
									)}
								>
									{item.body}
								</span>
							) : null}
						</span>
					</button>
					{expanded ? (
						<motion.div
							id={regionId}
							role="region"
							aria-labelledby={triggerId}
							initial={{ opacity: 0 }}
							animate={{ opacity: 1 }}
							transition={{ duration: 0.18, delay: reducedMotion ? 0 : 0.06 }}
							className="flex flex-wrap gap-1.5 px-3 pb-3 pl-14"
						>
							{item.actions?.map((action) => (
								<CardButton
									key={action.label}
									primary
									onClick={() => {
										action.onSelect(item);
										if (action.dismiss) onDismiss("action");
									}}
								>
									{action.label}
								</CardButton>
							))}
							<CardButton onClick={() => setRead(item.id, !read)}>
								{read ? "Mark unread" : "Mark read"}
							</CardButton>
							{dismissible ? (
								<CardButton onClick={() => onDismiss("button")}>
									Dismiss
								</CardButton>
							) : null}
						</motion.div>
					) : null}
				</div>
			</motion.div>
		</motion.div>
	);
}

function CardButton({
	primary,
	className,
	...props
}: ComponentProps<"button"> & { primary?: boolean }) {
	return (
		<button
			type="button"
			data-slot="inbox-popover-action"
			className={cn(
				"inline-flex h-7 cursor-pointer items-center rounded-lg px-2.5 font-medium text-xs outline-none transition-[background-color,scale] duration-150 ease-out focus-visible:ring-2 focus-visible:ring-ring/50 active:scale-[0.97]",
				primary
					? "bg-foreground text-background hover:bg-foreground/90"
					: "bg-muted text-foreground hover:bg-muted/70",
				className,
			)}
			{...props}
		/>
	);
}

function SkeletonStack() {
	return (
		<div data-slot="inbox-popover-skeleton">
			<span className="sr-only">Loading notifications</span>
			{[2, 1, 0].map((depth) => (
				<div
					key={depth}
					className="absolute inset-x-0 top-0 flex origin-bottom gap-3 rounded-xl border border-border/70 bg-card p-3"
					style={{
						height: ESTIMATED_HEIGHT,
						transform: `translateY(${depth * PEEK}px) scale(${1 - depth * SCALE_STEP})`,
						zIndex: 3 - depth,
					}}
				>
					{depth === 0 ? (
						<>
							<span className="size-8 shrink-0 animate-pulse rounded-full bg-muted" />
							<span className="flex flex-1 flex-col gap-2 pt-1">
								<span className="h-3 w-2/5 animate-pulse rounded bg-muted" />
								<span className="h-2.5 w-4/5 animate-pulse rounded bg-muted" />
							</span>
						</>
					) : null}
				</div>
			))}
		</div>
	);
}

/** Resistance that grows the further a pull goes past where it should stop. */
function rubberband(distance: number, dimension: number, constant = 0.55) {
	const sign = Math.sign(distance);
	const abs = Math.abs(distance);
	return (sign * (abs * dimension * constant)) / (dimension + constant * abs);
}

InboxPopover.Trigger = InboxPopoverTrigger;
InboxPopover.Content = InboxPopoverContent;

export default InboxPopover;
