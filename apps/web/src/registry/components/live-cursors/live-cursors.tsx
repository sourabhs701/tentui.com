"use client";

import {
	AnimatePresence,
	type MotionValue,
	motion,
	useReducedMotion,
	useReducedMotionConfig,
	useSpring,
} from "motion/react";
import {
	type ComponentProps,
	type RefObject,
	useCallback,
	useEffect,
	useLayoutEffect,
	useMemo,
	useRef,
	useState,
} from "react";

import { cn } from "@/lib/utils";

/** One remote participant and where their pointer is. */
export type LiveCursorUser = {
	/** Stable id, used for keys and for `self` exclusion. */
	id: string;
	/** Shown in the name tag, the user list, and join/leave announcements. */
	name: string;
	/** Hex colour for the arrow and tag. Picked from a palette by `id` if omitted. */
	color?: string;
	/** Horizontal position, in `coordinates` units, from the container's left edge. */
	x: number;
	/** Vertical position, in `coordinates` units, from the container's top edge. */
	y: number;
	/**
	 * When the user last moved, in ms since the epoch (`Date.now()`). If omitted,
	 * the component treats any change of `x` or `y` as activity.
	 */
	lastActiveAt?: number;
};

export type LiveCursorsProps = Omit<ComponentProps<"div">, "children"> & {
	/** Everyone present. Positions are relative to the container. */
	users: LiveCursorUser[];
	/** The local user's id. That user is never drawn, so nobody sees their own cursor. */
	self?: string;
	/**
	 * `"pixels"`: `x`/`y` are CSS pixels. `"fraction"`: `x`/`y` are 0-1 of the
	 * container's width and height, so cursors stay on the same content across
	 * different screen sizes.
	 * @default "pixels"
	 */
	coordinates?: "pixels" | "fraction";
	/**
	 * Ms without an update before a cursor fades out. It fades back in on the
	 * next update. `0` turns idle fading off.
	 * @default 8000
	 */
	idleAfter?: number;
	/**
	 * Show the name tag beside each arrow.
	 * @default true
	 */
	showNames?: boolean;
	/**
	 * Name of the visually hidden list of present users.
	 * @default "People here"
	 */
	label?: string;
};

/** Arrow tip to tag corner, in px. */
const TAG_OFFSET_X = 13;
const TAG_OFFSET_Y = 15;
/** Space a tag keeps from the container's edges before it flips. */
const EDGE = 6;
/** Vertical gap between stacked tags. */
const STACK_GAP = 3;

const GLIDE = { stiffness: 300, damping: 35, mass: 1 } as const;
const TAG_SPRING = {
	type: "spring",
	stiffness: 420,
	damping: 34,
	mass: 0.8,
} as const;

const PALETTE = [
	"#e11d48",
	"#7c3aed",
	"#2563eb",
	"#059669",
	"#f59e0b",
	"#db2777",
	"#4f46e5",
	"#0d9488",
] as const;

function colorFor(user: LiveCursorUser) {
	if (user.color) return user.color;
	let hash = 0;
	for (let i = 0; i < user.id.length; i++) {
		hash = (hash * 31 + user.id.charCodeAt(i)) >>> 0;
	}
	return PALETTE[hash % PALETTE.length];
}

/** White or near-black tag text, whichever contrasts more with the colour. */
function readableTextOn(color: string) {
	const hex = color.trim().replace(/^#/, "");
	const full =
		hex.length === 3
			? hex
					.split("")
					.map((c) => c + c)
					.join("")
			: hex.slice(0, 6);
	if (!/^[0-9a-f]{6}$/i.test(full)) return "#fff";
	const channel = (offset: number) => {
		const v = Number.parseInt(full.slice(offset, offset + 2), 16) / 255;
		return v <= 0.04045 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4;
	};
	const luminance =
		0.2126 * channel(0) + 0.7152 * channel(2) + 0.0722 * channel(4);
	// Pick whichever of white or near-black has the higher contrast ratio.
	return (luminance + 0.05) / 0.05 > 1.05 / (luminance + 0.05)
		? "#111827"
		: "#fff";
}

type Size = { width: number; height: number };
type TagSize = { width: number; height: number };
type Placement = { dx: number; dy: number; flipX: boolean; flipY: boolean };

/**
 * Where each name tag sits relative to its arrow tip. Tags flip to the left
 * near the right edge and above the arrow near the bottom edge, and tags that
 * would overlap stack, so every name stays readable.
 */
function placeTags(
	points: { id: string; x: number; y: number }[],
	tags: Map<string, TagSize>,
	size: Size,
) {
	const placements = new Map<string, Placement>();
	const placed: { x: number; y: number; w: number; h: number }[] = [];
	const ordered = [...points].sort(
		(a, b) => a.y - b.y || (a.id < b.id ? -1 : 1),
	);

	for (const point of ordered) {
		const tag = tags.get(point.id);
		// Unmeasured tags are placed on the next pass, before paint.
		if (!tag) continue;
		const flipX = point.x + TAG_OFFSET_X + tag.width + EDGE > size.width;
		const flipY = point.y + TAG_OFFSET_Y + tag.height + EDGE > size.height;
		const dx = flipX ? -tag.width - 4 : TAG_OFFSET_X;
		let dy = flipY ? -tag.height - 4 : TAG_OFFSET_Y;
		const step = (tag.height + STACK_GAP) * (flipY ? -1 : 1);

		for (let attempt = 0; attempt < 8; attempt++) {
			const box = {
				x: point.x + dx,
				y: point.y + dy,
				w: tag.width,
				h: tag.height,
			};
			const hit = placed.some(
				(other) =>
					box.x < other.x + other.w &&
					box.x + box.w > other.x &&
					box.y < other.y + other.h + STACK_GAP &&
					box.y + box.h + STACK_GAP > other.y,
			);
			if (!hit) break;
			dy += step;
		}
		placed.push({
			x: point.x + dx,
			y: point.y + dy,
			w: tag.width,
			h: tag.height,
		});
		placements.set(point.id, { dx, dy, flipX, flipY });
	}
	return placements;
}

/**
 * Tracks which users have gone idle. Activity is `lastActiveAt` when given,
 * otherwise the last time `x` or `y` changed. One timer wakes the hook at the
 * next idle transition.
 */
function useIdleUsers(users: LiveCursorUser[], idleAfter: number) {
	const activity = useRef(
		new Map<string, { x: number; y: number; t: number }>(),
	);
	const [idle, setIdle] = useState<ReadonlySet<string>>(() => new Set());
	const [tick, setTick] = useState(0);

	useEffect(() => {
		void tick;
		const now = Date.now();
		const seen = new Set<string>();
		for (const user of users) {
			seen.add(user.id);
			const prev = activity.current.get(user.id);
			const moved = !prev || prev.x !== user.x || prev.y !== user.y;
			const t = Math.max(
				user.lastActiveAt ?? 0,
				moved ? now : (prev?.t ?? now),
			);
			activity.current.set(user.id, { x: user.x, y: user.y, t });
		}
		for (const id of activity.current.keys()) {
			if (!seen.has(id)) activity.current.delete(id);
		}

		if (idleAfter <= 0) {
			setIdle((prev) => (prev.size === 0 ? prev : new Set()));
			return;
		}

		const next = new Set<string>();
		let wake = Number.POSITIVE_INFINITY;
		for (const [id, { t }] of activity.current) {
			const left = t + idleAfter - now;
			if (left <= 0) next.add(id);
			else wake = Math.min(wake, left);
		}
		setIdle((prev) =>
			prev.size === next.size && [...next].every((id) => prev.has(id))
				? prev
				: next,
		);
		if (wake === Number.POSITIVE_INFINITY) return;
		const timer = window.setTimeout(() => setTick((n) => n + 1), wake + 16);
		return () => window.clearTimeout(timer);
	}, [users, idleAfter, tick]);

	return idle;
}

function useElementSize(ref: RefObject<HTMLElement | null>) {
	const [size, setSize] = useState<Size | null>(null);
	useLayoutEffect(() => {
		const el = ref.current;
		if (!el) return;
		const update = () => {
			const width = el.offsetWidth;
			const height = el.offsetHeight;
			setSize((prev) =>
				prev && prev.width === width && prev.height === height
					? prev
					: { width, height },
			);
		};
		update();
		const observer = new ResizeObserver(update);
		observer.observe(el);
		return () => observer.disconnect();
	}, [ref]);
	return size;
}

/**
 * Glides a motion value toward `target` on a spring. A new target mid-glide
 * carries on from the current position and velocity. A resize or reduced
 * motion jumps instead.
 */
function useGlide(target: number, jump: boolean): MotionValue<number> {
	const value = useSpring(target, GLIDE);
	useLayoutEffect(() => {
		if (jump) value.jump(target);
		else value.set(target);
	}, [value, target, jump]);
	return value;
}

type CursorProps = {
	user: LiveCursorUser;
	x: number;
	y: number;
	idle: boolean;
	color: string;
	placement: Placement | undefined;
	showNames: boolean;
	reduceMotion: boolean;
	resized: boolean;
	onTagSize: (id: string, size: TagSize | null) => void;
};

function Cursor({
	user,
	x,
	y,
	idle,
	color,
	placement,
	showNames,
	reduceMotion,
	resized,
	onTagSize,
}: CursorProps) {
	const left = useGlide(x, reduceMotion || resized);
	const top = useGlide(y, reduceMotion || resized);
	const tagRef = useRef<HTMLDivElement>(null);
	const { id, name } = user;

	useLayoutEffect(() => {
		const el = tagRef.current;
		if (!showNames || !el || !name) {
			onTagSize(id, null);
			return;
		}
		onTagSize(id, { width: el.offsetWidth, height: el.offsetHeight });
		return () => onTagSize(id, null);
	}, [id, name, showNames, onTagSize]);

	// An idle cursor keeps its last spot while it fades, and the first
	// placement lands without a slide. Both refs update after commit, so a
	// StrictMode double render reads the same values.
	const lastPlacement = useRef<Placement | undefined>(undefined);
	const shown = placement ?? lastPlacement.current;
	const tagMove =
		reduceMotion || !lastPlacement.current ? { duration: 0 } : TAG_SPRING;
	useEffect(() => {
		if (placement) lastPlacement.current = placement;
	}, [placement]);

	const textColor = readableTextOn(color);

	return (
		<motion.div
			data-slot="live-cursor"
			data-user={user.id}
			data-idle={idle ? "" : undefined}
			className="pointer-events-none absolute top-0 left-0 will-change-transform"
			style={{ x: left, y: top, transformOrigin: "0 0" }}
			initial={reduceMotion ? { opacity: 0 } : { opacity: 0, scale: 0.6 }}
			animate={{
				opacity: idle ? 0 : 1,
				scale: 1,
				transition: idle
					? { duration: 0.4, ease: "easeOut" }
					: { duration: reduceMotion ? 0.15 : 0.18, ease: "easeOut" },
			}}
			exit={
				reduceMotion
					? { opacity: 0, transition: { duration: 0.15 } }
					: {
							opacity: 0,
							scale: 0.6,
							transition: { duration: 0.16, ease: "easeIn" },
						}
			}
		>
			<svg
				data-slot="live-cursor-arrow"
				width="20"
				height="21"
				viewBox="0 0 20 21"
				fill="none"
				aria-hidden="true"
				className="block -translate-x-[2.6px] -translate-y-[2.4px] overflow-visible drop-shadow-[0_1px_1.5px_rgb(0_0_0/0.3)]"
			>
				<path
					d="M3.6 2.7c-.6-.4-1.3.1-1.2.8l2.5 14.2c.1.7 1 .9 1.4.3l3.4-5.2c.2-.3.5-.5.9-.5l6.1-.4c.7 0 1-.9.4-1.4L3.6 2.7Z"
					fill={color}
					stroke="white"
					strokeWidth="1.5"
					strokeLinejoin="round"
				/>
			</svg>
			{showNames && name ? (
				<motion.div
					ref={tagRef}
					data-slot="live-cursor-tag"
					data-flipped={shown?.flipX ? "" : undefined}
					className="absolute top-0 left-0 whitespace-nowrap rounded-full px-2 py-[3px] font-medium text-[11.5px] leading-4 shadow-[0_1px_2px_rgb(0_0_0/0.18),inset_0_0_0_1px_rgb(255_255_255/0.18)]"
					style={{
						backgroundColor: color,
						color: textColor,
						transformOrigin: shown?.flipX ? "100% 0" : "0 0",
						visibility: shown ? "visible" : "hidden",
					}}
					initial={reduceMotion ? { opacity: 0 } : { opacity: 0, scale: 0.9 }}
					animate={{
						opacity: 1,
						scale: 1,
						x: shown?.dx ?? TAG_OFFSET_X,
						y: shown?.dy ?? TAG_OFFSET_Y,
					}}
					transition={{
						opacity: { duration: 0.18, ease: "easeOut" },
						scale: { duration: 0.18, ease: "easeOut" },
						x: tagMove,
						y: tagMove,
					}}
				>
					{name}
				</motion.div>
			) : null}
		</motion.div>
	);
}

/**
 * Named, coloured pointers for everyone else in a shared canvas or document.
 * Place it inside a relatively positioned container: it covers the container,
 * ignores pointer events, and draws each remote user's cursor gliding on a
 * spring toward its latest position.
 */
function LiveCursors({
	users,
	self,
	coordinates = "pixels",
	idleAfter = 8000,
	showNames = true,
	label = "People here",
	className,
	style,
	...props
}: LiveCursorsProps) {
	const rootRef = useRef<HTMLDivElement>(null);
	const size = useElementSize(rootRef);
	const prefersReducedMotion = useReducedMotion();
	const configReducedMotion = useReducedMotionConfig();
	const reduceMotion = Boolean(prefersReducedMotion || configReducedMotion);

	const others = useMemo(
		() => users.filter((user) => user.id !== self),
		[users, self],
	);
	const idle = useIdleUsers(others, idleAfter);

	// A resize moves fraction targets; jump there instead of gliding.
	const lastSize = useRef<Size | null>(null);
	const resized =
		!!size &&
		!!lastSize.current &&
		(lastSize.current.width !== size.width ||
			lastSize.current.height !== size.height);
	useEffect(() => {
		lastSize.current = size;
	});

	const [tagSizes, setTagSizes] = useState<Map<string, TagSize>>(
		() => new Map(),
	);
	const onTagSize = useCallback((id: string, next: TagSize | null) => {
		setTagSizes((prev) => {
			const current = prev.get(id);
			if (!next) {
				if (!current) return prev;
				const copy = new Map(prev);
				copy.delete(id);
				return copy;
			}
			if (
				current &&
				current.width === next.width &&
				current.height === next.height
			) {
				return prev;
			}
			return new Map(prev).set(id, next);
		});
	}, []);

	const points = useMemo(() => {
		if (!size) return [];
		return others.map((user) => ({
			user,
			id: user.id,
			x: coordinates === "fraction" ? user.x * size.width : user.x,
			y: coordinates === "fraction" ? user.y * size.height : user.y,
		}));
	}, [others, size, coordinates]);

	const placements = useMemo(
		() =>
			size
				? placeTags(
						points.filter((point) => !idle.has(point.id)),
						tagSizes,
						size,
					)
				: new Map<string, Placement>(),
		[points, idle, tagSizes, size],
	);

	const announcement = useJoinLeaveAnnouncement(others);

	return (
		<div
			ref={rootRef}
			data-slot="live-cursors"
			className={cn(
				"pointer-events-none absolute inset-0 z-10 overflow-hidden",
				className,
			)}
			style={style}
			{...props}
		>
			<div aria-hidden="true" className="contents">
				<AnimatePresence initial={false}>
					{points.map((point) => (
						<Cursor
							key={point.id}
							user={point.user}
							x={point.x}
							y={point.y}
							idle={idle.has(point.id)}
							color={colorFor(point.user)}
							placement={placements.get(point.id)}
							showNames={showNames}
							reduceMotion={reduceMotion}
							resized={resized}
							onTagSize={onTagSize}
						/>
					))}
				</AnimatePresence>
			</div>
			<ul data-slot="live-cursors-list" aria-label={label} className="sr-only">
				{others.map((user) => (
					<li key={user.id}>
						{idle.has(user.id) ? `${user.name}, idle` : user.name}
					</li>
				))}
			</ul>
			<div role="status" aria-live="polite" className="sr-only">
				{announcement}
			</div>
		</div>
	);
}

/** "Ana joined" / "Ben left", for users who arrive or go after mount. */
function useJoinLeaveAnnouncement(users: LiveCursorUser[]) {
	const known = useRef<Map<string, string> | null>(null);
	const [message, setMessage] = useState("");

	useEffect(() => {
		const current = new Map(users.map((user) => [user.id, user.name]));
		const prev = known.current;
		known.current = current;
		if (!prev) return;
		const joined = [...current].filter(([id]) => !prev.has(id));
		const left = [...prev].filter(([id]) => !current.has(id));
		const parts = [
			...joined.map(([, name]) => `${name} joined`),
			...left.map(([, name]) => `${name} left`),
		];
		if (parts.length > 0) setMessage(parts.join(". "));
	}, [users]);

	return message;
}

export type LiveCursorPosition = { x: number; y: number };

export type UseLiveCursorOptions = {
	/**
	 * Units for the reported position, matching `LiveCursors`' `coordinates`.
	 * @default "pixels"
	 */
	coordinates?: "pixels" | "fraction";
};

/**
 * Reports the local pointer's position relative to `ref`, at most once per
 * frame, in the units `LiveCursors` expects. Calls back with `null` when the
 * pointer leaves. Send the result to your presence backend.
 */
function useLiveCursor(
	ref: RefObject<HTMLElement | null>,
	onMove: (position: LiveCursorPosition | null) => void,
	{ coordinates = "pixels" }: UseLiveCursorOptions = {},
) {
	const callback = useRef(onMove);
	useLayoutEffect(() => {
		callback.current = onMove;
	});

	useEffect(() => {
		const el = ref.current;
		if (!el) return;
		let frame = 0;
		let pending: PointerEvent | null = null;

		const flush = () => {
			frame = 0;
			if (!pending) return;
			const rect = el.getBoundingClientRect();
			// Undo CSS zoom/scale so positions match the layout box.
			const scaleX = rect.width / (el.offsetWidth || 1);
			const scaleY = rect.height / (el.offsetHeight || 1);
			const x = (pending.clientX - rect.left) / scaleX;
			const y = (pending.clientY - rect.top) / scaleY;
			pending = null;
			callback.current(
				coordinates === "fraction"
					? {
							x: x / (el.offsetWidth || 1),
							y: y / (el.offsetHeight || 1),
						}
					: { x, y },
			);
		};
		const move = (event: PointerEvent) => {
			pending = event;
			if (!frame) frame = requestAnimationFrame(flush);
		};
		const leave = () => {
			pending = null;
			if (frame) cancelAnimationFrame(frame);
			frame = 0;
			callback.current(null);
		};

		el.addEventListener("pointermove", move);
		el.addEventListener("pointerleave", leave);
		return () => {
			el.removeEventListener("pointermove", move);
			el.removeEventListener("pointerleave", leave);
			if (frame) cancelAnimationFrame(frame);
		};
	}, [ref, coordinates]);
}

export { LiveCursors, useLiveCursor };
