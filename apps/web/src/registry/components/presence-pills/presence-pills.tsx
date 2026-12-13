"use client";

import { AnimatePresence, motion } from "motion/react";
import {
	type HTMLAttributes,
	type MouseEvent,
	type MouseEventHandler,
	useId,
	useState,
	useSyncExternalStore,
} from "react";

import { cn } from "@/lib/utils";

export const PRESENCE_STATUSES = ["online", "away", "offline"] as const;

export type PresenceStatus = (typeof PRESENCE_STATUSES)[number];

export type PresencePillSize = "sm" | "md";

const DEFAULT_LABELS: Record<PresenceStatus, string> = {
	online: "Online",
	away: "Away",
	offline: "Offline",
};

/** Surface, border and text tones. Colour changes cross-fade through CSS. */
const TONES: Record<PresenceStatus, string> = {
	online:
		"border-emerald-600/20 bg-emerald-500/10 text-emerald-800 dark:border-emerald-400/20 dark:bg-emerald-400/10 dark:text-emerald-200",
	away: "border-amber-600/25 bg-amber-500/12 text-amber-900 dark:border-amber-400/20 dark:bg-amber-400/10 dark:text-amber-100",
	offline: "border-border bg-muted/60 text-muted-foreground dark:bg-muted/40",
};

/** The dot keeps a slightly brighter tone than the text it sits beside. */
const DOT_TONES: Record<PresenceStatus, string> = {
	online: "text-emerald-500 dark:text-emerald-400",
	away: "text-amber-500 dark:text-amber-400",
	offline: "text-zinc-400 dark:text-zinc-500",
};

/**
 * The dot is a filled circle with a masked cutout. Moving and resizing the
 * cutout morphs it: none for online, a crescent for away, a ring for offline.
 */
const CUTOUTS: Record<PresenceStatus, { cx: number; cy: number; r: number }> = {
	online: { cx: 6, cy: 6, r: 0 },
	away: { cx: 3.1, cy: 3.1, r: 3.5 },
	offline: { cx: 6, cy: 6, r: 2.6 },
};

const MORPH_SPRING = { type: "spring", stiffness: 300, damping: 26 } as const;
const FADE = { duration: 0.25, ease: [0.23, 1, 0.32, 1] } as const;
const INSTANT = { duration: 0 } as const;

/** One slow inhale and exhale of the halo, online only. */
const BREATH = {
	duration: 2.4,
	ease: "easeInOut",
	repeat: Number.POSITIVE_INFINITY,
} as const;

const SIZES = {
	sm: { pill: "h-5 gap-1.5 px-2 text-[11px]", dot: "size-1.5" },
	md: { pill: "h-6 gap-1.5 px-2.5 text-xs", dot: "size-2" },
} as const;

/** Colour cross-fade plus the press scale, each on its own curve. */
const SURFACE_TRANSITION =
	"[transition:background-color_250ms_ease-out,border-color_250ms_ease-out,color_250ms_ease-out,scale_160ms_ease-out,filter_150ms_ease-out] motion-reduce:[transition:scale_160ms_ease-out]";

export interface PresencePillProps
	extends Omit<HTMLAttributes<HTMLElement>, "children" | "onClick"> {
	/** Controlled status. */
	status?: PresenceStatus;
	/** Initial status when uncontrolled. */
	defaultStatus?: PresenceStatus;
	/**
	 * Called with the next status when the pill is pressed. Passing it makes
	 * the pill a button that cycles online, away and offline.
	 */
	onStatusChange?: (status: PresenceStatus) => void;
	/** Called when the pill is pressed. Passing it makes the pill a button. Call `event.preventDefault()` to skip the status cycle. */
	onClick?: MouseEventHandler<HTMLButtonElement>;
	/** Renders only the dot, with the label in a hover tooltip and for screen readers. */
	compact?: boolean;
	/** Relative time shown after the label while away or offline, for example "12 min ago". */
	lastSeen?: string;
	/** Who or what the status describes, for example "Maya". Prefixes the announced status. */
	subject?: string;
	/** Replaces the default "Online", "Away" and "Offline" labels. */
	labels?: Partial<Record<PresenceStatus, string>>;
	/** Pill height: `sm` 20px, `md` 24px. */
	size?: PresencePillSize;
}

const REDUCED_MOTION_QUERY = "(prefers-reduced-motion: reduce)";

function subscribeToReducedMotion(onChange: () => void) {
	const query = window.matchMedia(REDUCED_MOTION_QUERY);
	query.addEventListener("change", onChange);
	return () => query.removeEventListener("change", onChange);
}

/** Reads the media query after hydration, so server and client markup match. */
function usePrefersReducedMotion() {
	return useSyncExternalStore(
		subscribeToReducedMotion,
		() => window.matchMedia(REDUCED_MOTION_QUERY).matches,
		() => false,
	);
}

function nextStatus(status: PresenceStatus): PresenceStatus {
	const index = PRESENCE_STATUSES.indexOf(status);
	return PRESENCE_STATUSES[(index + 1) % PRESENCE_STATUSES.length] ?? status;
}

function PresenceDot({
	status,
	reduceMotion,
	className,
}: {
	status: PresenceStatus;
	reduceMotion: boolean;
	className?: string;
}) {
	// SVG ids can't hold the colons or guillemets React's ids may contain.
	const maskId = `presence-cutout-${useId().replace(/[^a-zA-Z0-9_-]/g, "")}`;
	const online = status === "online";

	return (
		<span
			aria-hidden
			data-slot="presence-dot"
			className={cn(
				"relative inline-flex shrink-0 rounded-full transition-[color,box-shadow] duration-250 ease-out motion-reduce:transition-none",
				DOT_TONES[status],
				// With motion reduced, a still ring stands in for the breathing halo.
				reduceMotion && online && "ring-2 ring-current/25",
				className,
			)}
		>
			<AnimatePresence initial={false}>
				{online && !reduceMotion ? (
					<motion.span
						key="halo"
						data-slot="presence-halo"
						className="absolute inset-0 rounded-full bg-current"
						initial={{ opacity: 0, transform: "scale(1)" }}
						animate={{
							opacity: [0.4, 0.12, 0.4],
							transform: ["scale(1)", "scale(2.4)", "scale(1)"],
						}}
						exit={{ opacity: 0, transform: "scale(1)", transition: FADE }}
						transition={BREATH}
					/>
				) : null}
			</AnimatePresence>
			<svg viewBox="0 0 12 12" className="relative size-full overflow-visible">
				<mask id={maskId}>
					<rect width="12" height="12" fill="white" />
					<motion.circle
						initial={false}
						animate={CUTOUTS[status]}
						transition={reduceMotion ? INSTANT : MORPH_SPRING}
						fill="black"
					/>
				</mask>
				<circle
					cx="6"
					cy="6"
					r="6"
					fill="currentColor"
					mask={`url(#${maskId})`}
				/>
			</svg>
		</span>
	);
}

export function PresencePill({
	status: statusProp,
	defaultStatus = "offline",
	onStatusChange,
	onClick,
	compact = false,
	lastSeen,
	subject,
	labels,
	size = "md",
	className,
	...props
}: PresencePillProps) {
	const [uncontrolledStatus, setUncontrolledStatus] = useState(defaultStatus);
	const status = statusProp ?? uncontrolledStatus;
	const reduceMotion = usePrefersReducedMotion();

	const text = { ...DEFAULT_LABELS, ...labels };
	const detail = status === "online" ? undefined : lastSeen;
	const announcement = [subject, text[status], detail]
		.filter(Boolean)
		.join(", ");
	const interactive = Boolean(onClick || onStatusChange);
	const labelTransition = reduceMotion ? INSTANT : FADE;

	function handleClick(event: MouseEvent<HTMLButtonElement>) {
		onClick?.(event);
		if (event.defaultPrevented) return;
		const next = nextStatus(status);
		if (statusProp === undefined) setUncontrolledStatus(next);
		onStatusChange?.(next);
	}

	const visual = compact ? (
		<>
			<PresenceDot
				status={status}
				reduceMotion={reduceMotion}
				className="size-2.5"
			/>
			<span
				aria-hidden
				data-slot="presence-tooltip"
				className="pointer-events-none absolute bottom-full left-1/2 mb-1.5 -translate-x-1/2 scale-95 whitespace-nowrap rounded-md bg-foreground px-1.5 py-0.5 font-medium text-[11px] text-background opacity-0 shadow-sm transition-[opacity,scale] duration-150 ease-out group-focus-visible/presence:scale-100 group-focus-visible/presence:opacity-100 motion-reduce:transition-none [@media(hover:hover)_and_(pointer:fine)]:group-hover/presence:scale-100 [@media(hover:hover)_and_(pointer:fine)]:group-hover/presence:opacity-100"
				style={{ transformOrigin: "50% 100%" }}
			>
				{detail ? `${text[status]} · ${detail}` : text[status]}
			</span>
		</>
	) : (
		<>
			<PresenceDot
				status={status}
				reduceMotion={reduceMotion}
				className={SIZES[size].dot}
			/>
			{/* Every label shares one grid cell, so the pill is as wide as the longest. */}
			<span aria-hidden className="grid">
				{PRESENCE_STATUSES.map((value) => {
					const active = value === status;
					return (
						<motion.span
							key={value}
							className="col-start-1 row-start-1 whitespace-nowrap"
							initial={false}
							animate={{
								opacity: active ? 1 : 0,
								filter: active || reduceMotion ? "blur(0px)" : "blur(2px)",
							}}
							transition={labelTransition}
						>
							{text[value]}
						</motion.span>
					);
				})}
			</span>
			<AnimatePresence initial={false}>
				{detail ? (
					<motion.span
						key="last-seen"
						aria-hidden
						data-slot="presence-last-seen"
						className="-ml-1.5 overflow-hidden whitespace-nowrap"
						initial={{ width: 0, opacity: 0 }}
						animate={{ width: "auto", opacity: 1 }}
						exit={{ width: 0, opacity: 0 }}
						transition={reduceMotion ? INSTANT : MORPH_SPRING}
					>
						<span className="pl-1.5 opacity-70">· {detail}</span>
					</motion.span>
				) : null}
			</AnimatePresence>
		</>
	);

	const shared = {
		"data-slot": "presence-pill",
		"data-status": status,
		...props,
		className: cn(
			"group/presence relative inline-flex shrink-0 items-center align-middle font-medium leading-none",
			compact
				? "size-3.5 justify-center rounded-full bg-background"
				: cn("rounded-full border", SIZES[size].pill, TONES[status]),
			SURFACE_TRANSITION,
			className,
		),
	};

	if (interactive) {
		return (
			<button
				type="button"
				{...shared}
				onClick={handleClick}
				className={cn(
					"cursor-pointer select-none outline-none [-webkit-tap-highlight-color:transparent] focus-visible:ring-2 focus-visible:ring-ring/60 focus-visible:ring-offset-2 focus-visible:ring-offset-background active:scale-[0.97] [@media(hover:hover)_and_(pointer:fine)]:hover:brightness-[0.97] dark:[@media(hover:hover)_and_(pointer:fine)]:hover:brightness-125",
					shared.className,
				)}
			>
				{visual}
				<span className="sr-only" aria-live="polite" aria-atomic>
					{announcement}
				</span>
			</button>
		);
	}

	return (
		<span role="status" aria-live="polite" aria-atomic {...shared}>
			{visual}
			<span className="sr-only">{announcement}</span>
		</span>
	);
}

export default PresencePill;
