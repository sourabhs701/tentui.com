"use client";

import { motion, useReducedMotion } from "motion/react";
import {
	type ComponentProps,
	type FocusEvent,
	type MouseEvent,
	type PointerEvent,
	useEffect,
	useRef,
	useState,
} from "react";
import { useWebHaptics } from "web-haptics/react";

import { cn } from "@/lib/utils";

/** Fan-out spring: firm enough to feel direct, damped so the row never wobbles. */
const FAN_SPRING = { type: "spring", stiffness: 380, damping: 32 } as const;
/** The lift is a small move, so it settles faster than the fan, without a wobble. */
const LIFT_SPRING = { type: "spring", stiffness: 520, damping: 38 } as const;
const LABEL_TRANSITION = { duration: 0.15, ease: [0.23, 1, 0.32, 1] } as const;
const INSTANT = { duration: 0 } as const;
/** Delay per step away from the avatar the fan opens from, in seconds. */
const FAN_STAGGER = 0.02;
const LIFT = { scale: 1.08, y: -4 } as const;
/** Gap between avatars once the stack is fanned out, in px. */
const FAN_GAP = 6;
/** Share of each avatar left visible while the stack is collapsed. */
const COLLAPSED_STEP = 0.64;
/** Hairline that defines a photo's edge against a surface of the same tone. */
const HAIRLINE_CLASS_NAME =
	"after:pointer-events-none after:absolute after:inset-0 after:rounded-full after:shadow-[inset_0_0_0_1px_rgb(0_0_0/0.05)] after:content-[''] dark:after:shadow-[inset_0_0_0_1px_rgb(255_255_255/0.07)]";

const SIZES = {
	sm: { px: 28, text: "text-[10px]" },
	md: { px: 36, text: "text-xs" },
	lg: { px: 44, text: "text-sm" },
} as const;

/** Tinted initials backgrounds, picked by name so a person keeps their colour. */
const FALLBACK_TONES = [
	"bg-sky-500/15 text-sky-700 dark:bg-sky-400/20 dark:text-sky-200",
	"bg-violet-500/15 text-violet-700 dark:bg-violet-400/20 dark:text-violet-200",
	"bg-emerald-500/15 text-emerald-700 dark:bg-emerald-400/20 dark:text-emerald-200",
	"bg-amber-500/20 text-amber-800 dark:bg-amber-400/20 dark:text-amber-200",
	"bg-rose-500/15 text-rose-700 dark:bg-rose-400/20 dark:text-rose-200",
	"bg-teal-500/15 text-teal-700 dark:bg-teal-400/20 dark:text-teal-200",
] as const;

export type AvatarStackSize = keyof typeof SIZES;

export interface AvatarStackPerson {
	/** Full name, used for the label, the accessible name and the initials. */
	name: string;
	/** Image URL. Falls back to initials when missing or when it fails to load. */
	src?: string;
	/** Stable key. Defaults to the name and position. */
	id?: string;
	/** Renders the avatar as a link, for example to a profile page. */
	href?: string;
}

export interface AvatarStackProps
	extends Omit<ComponentProps<"div">, "children"> {
	/** People in the stack, in display order. */
	people: AvatarStackPerson[];
	/** Most avatars to show (at least 1) before the rest collapse into a "+N" badge. */
	max?: number;
	/** Avatar diameter: `sm` 28px, `md` 36px, `lg` 44px. */
	size?: AvatarStackSize;
	/** Prefix for the group's accessible name, for example "Team". */
	label?: string;
	/** Controlled index of the lifted, labelled avatar. `null` for none. */
	activeIndex?: number | null;
	/** Initial active index when uncontrolled. */
	defaultActiveIndex?: number | null;
	/** Called when the active avatar changes from hover, focus or touch. */
	onActiveIndexChange?: (index: number | null) => void;
	/** Called with the hidden people when the "+N" badge is pressed. */
	onOverflowClick?: (hidden: AvatarStackPerson[]) => void;
	/** Fire a light haptic tick when a tap opens the stack on touch devices. */
	haptics?: boolean;
}

const listFormat =
	typeof Intl !== "undefined" && "ListFormat" in Intl
		? new Intl.ListFormat("en", { style: "long", type: "conjunction" })
		: null;

function formatList(items: string[]) {
	if (listFormat) return listFormat.format(items);
	return items.join(", ");
}

function others(count: number) {
	return `${count} ${count === 1 ? "other" : "others"}`;
}

function getInitials(name: string) {
	const words = name.trim().split(/\s+/).filter(Boolean);
	const first = words[0]?.[0] ?? "";
	const last = words.length > 1 ? (words[words.length - 1]?.[0] ?? "") : "";
	return (first + last).toUpperCase();
}

function toneFor(name: string) {
	let hash = 0;
	for (const char of name) hash = (hash * 31 + char.charCodeAt(0)) | 0;
	return FALLBACK_TONES[Math.abs(hash) % FALLBACK_TONES.length];
}

/**
 * Initials sit underneath the photo, so a slow image never shows an empty
 * circle and a broken one simply disappears to reveal them.
 */
function AvatarFace({
	person,
	size,
}: {
	person: AvatarStackPerson;
	size: AvatarStackSize;
}) {
	const [failed, setFailed] = useState(false);
	const [loaded, setLoaded] = useState(false);
	const imageRef = useRef<HTMLImageElement>(null);

	// An image can load or fail before hydration attaches its handlers.
	useEffect(() => {
		const image = imageRef.current;
		if (!image?.complete) return;
		if (image.naturalWidth === 0) setFailed(true);
		else setLoaded(true);
	}, []);

	return (
		<span
			className={cn(
				"relative flex size-full select-none items-center justify-center overflow-hidden rounded-full font-semibold tracking-tight",
				SIZES[size].text,
				// Once the photo is in, drop the tint so it can't fringe the edge.
				loaded ? "text-transparent" : toneFor(person.name),
				HAIRLINE_CLASS_NAME,
			)}
		>
			{getInitials(person.name)}
			{person.src && !failed ? (
				<img
					ref={imageRef}
					src={person.src}
					alt=""
					draggable={false}
					decoding="async"
					onLoad={() => setLoaded(true)}
					onError={() => setFailed(true)}
					className="absolute inset-0 size-full object-cover"
				/>
			) : null}
		</span>
	);
}

function NameLabel({
	visible,
	reducedMotion,
	align = "center",
	children,
}: {
	visible: boolean;
	reducedMotion: boolean;
	/** `end` keeps long labels on the trailing badge from spilling past the row. */
	align?: "center" | "end";
	children: string;
}) {
	return (
		<motion.span
			aria-hidden="true"
			data-slot="avatar-stack-label"
			initial={false}
			// The resting offset is the same with reduced motion, so server and
			// client markup match; the instant transition means it never moves.
			animate={{ opacity: visible ? 1 : 0, y: visible ? 0 : 4 }}
			transition={reducedMotion ? INSTANT : LABEL_TRANSITION}
			className={cn(
				"pointer-events-none absolute bottom-[calc(100%+10px)] whitespace-nowrap rounded-md bg-foreground px-2 py-1 font-medium text-[11px] text-background leading-none shadow-[0_6px_16px_-6px_rgba(0,0,0,0.35)]",
				align === "end" ? "right-0" : "left-1/2 -translate-x-1/2",
			)}
		>
			{children}
		</motion.span>
	);
}

/** Pointer, pen or mouse: anything that can hover without pressing. */
function canHover(event: PointerEvent) {
	return event.pointerType !== "touch";
}

/**
 * Overlapping avatars that fan apart around the one you reach for, lifting
 * it and showing its name. Hover, keyboard focus and touch share one model.
 */
export function AvatarStack({
	people,
	max = 5,
	size = "md",
	label,
	activeIndex: activeIndexProp,
	defaultActiveIndex = null,
	onActiveIndexChange,
	onOverflowClick,
	haptics = true,
	className,
	style,
	onPointerLeave,
	onBlur,
	...props
}: AvatarStackProps) {
	const rootRef = useRef<HTMLDivElement>(null);
	const reducedMotion = useReducedMotion() ?? false;
	const { trigger: haptic } = useWebHaptics();

	const [uncontrolledActive, setUncontrolledActive] =
		useState(defaultActiveIndex);
	const [open, setOpen] = useState(false);
	/** Where the fan opened from; that avatar stays under the pointer. */
	const [anchor, setAnchor] = useState<number | null>(null);
	const [overflowActive, setOverflowActive] = useState(false);
	const [touchOpen, setTouchOpen] = useState(false);
	/** Set on a touch press that only revealed a link, so it doesn't navigate. */
	const swallowClickRef = useRef(false);
	/** True while a mouse or pen is over the stack, so blur doesn't fold it. */
	const hoveredRef = useRef(false);

	const limit = Number.isFinite(max) ? Math.max(1, Math.floor(max)) : 5;
	const visible = people.slice(0, limit);
	const hidden = people.slice(limit);
	const slotCount = visible.length + (hidden.length > 0 ? 1 : 0);

	const rawActive =
		activeIndexProp !== undefined ? activeIndexProp : uncontrolledActive;
	const active =
		rawActive !== null && rawActive >= 0 && rawActive < visible.length
			? rawActive
			: null;
	const expanded = open || active !== null || overflowActive;
	// A controlled `activeIndex` can open the stack without a pointer. Pin
	// the fan to the first avatar it opened on, so stepping through the row
	// lifts each face in place instead of sliding the whole row.
	if (expanded && anchor === null && active !== null) setAnchor(active);
	if (!expanded && anchor !== null) setAnchor(null);
	const origin = Math.min(anchor ?? active ?? 0, Math.max(0, slotCount - 1));

	const { px } = SIZES[size];
	const collapsedStep = Math.round(px * COLLAPSED_STEP);
	const expandedStep = px + FAN_GAP;
	// Folded, the badge is mostly under the avatar before it; shift its count
	// into the visible crescent so the "+" isn't clipped.
	const badgeTextOffset = Math.round((px - collapsedStep) / 2);
	const width = slotCount > 0 ? (slotCount - 1) * collapsedStep + px : 0;

	const setActive = (next: number | null) => {
		if (next === active) return;
		if (activeIndexProp === undefined) setUncontrolledActive(next);
		onActiveIndexChange?.(next);
	};

	const reveal = (index: number) => {
		setOpen(true);
		setAnchor((current) => current ?? index);
		if (index < visible.length) {
			setOverflowActive(false);
			setActive(index);
		} else {
			setOverflowActive(true);
			setActive(null);
		}
	};

	const collapse = () => {
		setOpen(false);
		setTouchOpen(false);
		setOverflowActive(false);
		setAnchor(null);
		setActive(null);
	};

	// A tap outside closes a stack that a tap opened.
	const collapseRef = useRef(collapse);
	useEffect(() => {
		collapseRef.current = collapse;
	});
	useEffect(() => {
		if (!touchOpen) return;
		const onPointerDown = (event: globalThis.PointerEvent) => {
			if (!rootRef.current?.contains(event.target as Node))
				collapseRef.current();
		};
		document.addEventListener("pointerdown", onPointerDown);
		return () => document.removeEventListener("pointerdown", onPointerDown);
	}, [touchOpen]);

	const onSlotPointerDown = (event: PointerEvent, index: number) => {
		swallowClickRef.current = false;
		if (canHover(event)) return;
		const isActive = index < visible.length ? active === index : overflowActive;
		swallowClickRef.current = !isActive;
		if (isActive && index < visible.length && !visible[index]?.href) {
			collapse();
			return;
		}
		if (!touchOpen && haptics) void haptic("light");
		setTouchOpen(true);
		reveal(index);
	};

	const xFor = (index: number) =>
		expanded
			? origin * collapsedStep + (index - origin) * expandedStep
			: index * collapsedStep;

	const fanTransition = (index: number) =>
		reducedMotion
			? INSTANT
			: {
					...FAN_SPRING,
					delay: expanded ? Math.abs(index - origin) * FAN_STAGGER : 0,
				};

	const groupLabel = (() => {
		const names = visible.map((person) => person.name);
		const list = formatList(
			hidden.length > 0 ? [...names, others(hidden.length)] : names,
		);
		return label ? `${label}: ${list}` : list;
	})();

	const overflowLabel = (() => {
		const shown = hidden.slice(0, 2).map((person) => person.name);
		const rest = hidden.length - shown.length;
		return formatList(rest > 0 ? [...shown, `${rest} more`] : shown);
	})();

	const ringClassName =
		"rounded-full shadow-[0_0_0_2px_var(--avatar-stack-ring,var(--background))]";
	const focusClassName =
		"outline-none focus-visible:outline-2 focus-visible:outline-ring focus-visible:outline-offset-2 focus-visible:outline-solid";
	// Widens each hit area over the fanned gap so the stack doesn't collapse
	// while the pointer crosses from one avatar to the next.
	const Badge = onOverflowClick ? motion.button : motion.span;
	const hitClassName =
		"before:-inset-[4px] before:absolute before:rounded-full before:content-['']";

	if (people.length === 0) return null;

	return (
		<div
			ref={rootRef}
			role="group"
			aria-label={groupLabel}
			data-slot="avatar-stack"
			data-state={expanded ? "open" : "closed"}
			className={cn(
				"relative isolate inline-block shrink-0 align-middle",
				className,
			)}
			style={{ width, height: px, ...style }}
			onPointerLeave={(event) => {
				onPointerLeave?.(event);
				if (!canHover(event)) return;
				hoveredRef.current = false;
				if (!touchOpen) collapse();
			}}
			onBlur={(event: FocusEvent<HTMLDivElement>) => {
				onBlur?.(event);
				const leaving = !event.currentTarget.contains(
					event.relatedTarget as Node | null,
				);
				if (leaving && !hoveredRef.current) collapse();
			}}
			{...props}
		>
			{visible.map((person, index) => {
				const isActive = active === index;
				const Face = person.href ? motion.a : motion.span;
				return (
					<motion.div
						key={person.id ?? `${person.name}-${index}`}
						className="absolute top-0 left-0"
						style={{
							width: px,
							height: px,
							zIndex: isActive ? slotCount + 1 : slotCount - index,
						}}
						initial={false}
						animate={{ x: xFor(index) }}
						transition={fanTransition(index)}
					>
						<Face
							data-slot="avatar-stack-item"
							data-active={isActive || undefined}
							href={person.href}
							// Focus reveals the name, the same as hover.
							tabIndex={person.href ? undefined : 0}
							role={person.href ? undefined : "img"}
							aria-label={person.name}
							className={cn(
								"relative block size-full cursor-default [-webkit-tap-highlight-color:transparent]",
								person.href && "cursor-pointer",
								ringClassName,
								focusClassName,
								hitClassName,
							)}
							initial={false}
							animate={isActive ? LIFT : { scale: 1, y: 0 }}
							transition={reducedMotion ? INSTANT : LIFT_SPRING}
							onPointerEnter={(event: PointerEvent) => {
								if (!canHover(event)) return;
								hoveredRef.current = true;
								reveal(index);
							}}
							onPointerDown={(event: PointerEvent) =>
								onSlotPointerDown(event, index)
							}
							onFocus={() => reveal(index)}
							onClick={(event: MouseEvent) => {
								if (swallowClickRef.current) event.preventDefault();
								swallowClickRef.current = false;
							}}
						>
							<AvatarFace key={person.src} person={person} size={size} />
						</Face>
						<NameLabel visible={isActive} reducedMotion={reducedMotion}>
							{person.name}
						</NameLabel>
					</motion.div>
				);
			})}

			{hidden.length > 0 ? (
				<motion.div
					className="absolute top-0 left-0"
					style={{
						width: px,
						height: px,
						zIndex: overflowActive ? slotCount + 1 : 0,
					}}
					initial={false}
					animate={{ x: xFor(visible.length) }}
					transition={fanTransition(visible.length)}
				>
					<Badge
						type={onOverflowClick ? "button" : undefined}
						data-slot="avatar-stack-overflow"
						// Without a handler the badge is not a control, but it still
						// takes focus so keyboard users can read who is hidden.
						tabIndex={onOverflowClick ? undefined : 0}
						role={onOverflowClick ? undefined : "img"}
						aria-label={`${onOverflowClick ? "Show " : ""}${others(hidden.length)}: ${hidden.map((person) => person.name).join(", ")}`}
						className={cn(
							"relative flex size-full cursor-default select-none items-center justify-center bg-muted font-semibold text-muted-foreground tabular-nums tracking-tight transition-colors duration-150 ease-out [-webkit-tap-highlight-color:transparent]",
							onOverflowClick && "cursor-pointer hover:text-foreground",
							SIZES[size].text,
							ringClassName,
							focusClassName,
							hitClassName,
						)}
						initial={false}
						animate={overflowActive ? LIFT : { scale: 1, y: 0 }}
						// Presses from the lifted scale, so the badge dips rather than
						// drops. The prop stays set under reduced motion (empty target):
						// Motion adds `tabindex` with it, so toggling it would break
						// hydration.
						whileTap={
							onOverflowClick
								? reducedMotion
									? {}
									: { scale: (overflowActive ? LIFT.scale : 1) * 0.96 }
								: undefined
						}
						transition={reducedMotion ? INSTANT : LIFT_SPRING}
						onPointerEnter={(event: PointerEvent) => {
							if (!canHover(event)) return;
							hoveredRef.current = true;
							reveal(visible.length);
						}}
						onPointerDown={(event: PointerEvent) =>
							onSlotPointerDown(event, visible.length)
						}
						onFocus={() => reveal(visible.length)}
						onClick={() => {
							swallowClickRef.current = false;
							onOverflowClick?.(hidden);
						}}
					>
						<span
							aria-hidden="true"
							className={cn(
								"pointer-events-none absolute inset-0 rounded-full",
								HAIRLINE_CLASS_NAME,
							)}
						/>
						<motion.span
							className="relative"
							initial={false}
							animate={{ x: expanded ? 0 : badgeTextOffset }}
							transition={reducedMotion ? INSTANT : FAN_SPRING}
						>
							+{hidden.length}
						</motion.span>
					</Badge>
					<NameLabel
						visible={overflowActive}
						reducedMotion={reducedMotion}
						align="end"
					>
						{overflowLabel}
					</NameLabel>
				</motion.div>
			) : null}
		</div>
	);
}
