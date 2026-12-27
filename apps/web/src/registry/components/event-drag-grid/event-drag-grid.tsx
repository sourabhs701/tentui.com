"use client";

import {
	animate,
	type MotionStyle,
	type MotionValue,
	motion,
	motionValue,
	useReducedMotion,
	useReducedMotionConfig,
	useTransform,
} from "motion/react";
import {
	type ComponentProps,
	type CSSProperties,
	type KeyboardEvent,
	type MouseEvent as ReactMouseEvent,
	type ReactNode,
	type PointerEvent as ReactPointerEvent,
	useEffect,
	useId,
	useLayoutEffect,
	useRef,
	useState,
} from "react";
import { useWebHaptics } from "web-haptics/react";

import { cn } from "@/lib/utils";

export interface EventGridDay {
	/** A stable id, unique in the grid. Events point to it with `day`. */
	id: string;
	/** Short name in the header, such as "Mon". */
	label: string;
	/** Second part of the header, such as the date. */
	detail?: string;
	/** Full name for screen readers, such as "Monday 12 January". Defaults to label and detail. */
	name?: string;
	/** Marks the column as today. */
	today?: boolean;
}

export interface EventGridSlot {
	/** Id of the day (or room, or person) the slot is in. */
	day: string;
	/** Start, in minutes from midnight. 9:30 is 570. */
	start: number;
	/** End, in minutes from midnight. */
	end: number;
}

export interface GridEvent extends EventGridSlot {
	/** A stable id, unique in the grid. */
	id: string;
	/** Shown in the event and read by screen readers. */
	title: string;
	/** Any CSS colour. The fill, text, and edge are mixed from it for both themes. */
	color?: string;
	/** The event can't be moved or stretched. */
	locked?: boolean;
}

export interface EventGridChange<T> {
	/** `resize` when the length changed, `move` when only the place did. */
	type: "create" | "move" | "resize";
	/** The event as it is now. */
	event: T;
	/** The event as it was. Missing for `create`. */
	previous?: T;
}

export interface EventGridEventState extends EventGridSlot {
	/** The event is being moved or stretched. `day`, `start`, and `end` are where it would land. */
	held: boolean;
	/** The slot under the held event won't take it. */
	refused: boolean;
	/** There is only room for one line. */
	compact: boolean;
}

export interface EventDragGridProps<T extends GridEvent>
	extends Omit<ComponentProps<"div">, "children"> {
	/** The columns. Usually days, but rooms or people work the same way. */
	days: EventGridDay[];
	/** The events (controlled). Update them from `onEventsChange`. */
	events?: T[];
	/** The events on mount (uncontrolled). */
	defaultEvents?: T[];
	/** Called once per drop that changes something, with the new events and what changed. */
	onEventsChange?: (events: T[], change: EventGridChange<T>) => void;
	/**
	 * Turns a slot drawn on the grid into an event. Return `null` to add nothing,
	 * for example when you open a form instead. Without it, drawing is off.
	 */
	createEvent?: (slot: EventGridSlot) => T | null;
	/** Called when an event is clicked, or on Enter. */
	onEventClick?: (event: T) => void;
	/** Return `false` to refuse a slot. `event` is `null` while a new one is drawn. */
	canPlace?: (slot: EventGridSlot, event: T | null) => boolean;
	/** Replaces the content of an event. The grid draws the surface around it. */
	renderEvent?: (event: T, state: EventGridEventState) => ReactNode;
	/** First hour on the grid. 8.5 is 8:30. */
	startHour?: number;
	/** Last hour on the grid, up to 24. */
	endHour?: number;
	/** Size of a slot in minutes. Everything snaps to it. */
	step?: number;
	/** Shortest event, in minutes. Defaults to `step`. */
	minDuration?: number;
	/** Length of an event added by keyboard or a long press, in minutes. */
	defaultDuration?: number;
	/** Height of an hour in px. */
	hourHeight?: number;
	/** Hour to scroll to on mount, when the grid has a limited height. */
	defaultScrollHour?: number;
	/** Draws a line at the current time. Hidden while that is outside the hours. */
	now?: { day: string; time: number };
	/** Turns minutes from midnight into text. Defaults to "9:30". */
	formatTime?: (minutes: number) => string;
	/** Turns off moving, stretching, and drawing. */
	disabled?: boolean;
	/** Text in an event while it is drawn. */
	createLabel?: string;
	/** Text in a held event over a slot that won't take it. */
	refusedLabel?: string;
	/** Accessible name of the grid. */
	label?: string;
	/** Light haptic tap each time the event moves to another slot (where supported). */
	haptics?: boolean;
	/** Class for each event surface. */
	eventClassName?: string;
}

/** How much of a day's width events use. The rest stays free to draw on. */
const DAY_SPAN = 0.94;
/** Movement before a mouse press becomes a drag. */
const DRAG_SLOP = 4;
/** Hold before a touch picks up, so swipes still scroll. */
const TOUCH_HOLD_MS = 220;
/** How far past the border of a day the pointer goes before the event follows, in days. */
const DAY_HYSTERESIS = 0.06;
/** How much a held event leans towards the pointer inside its day, in days. */
const LEAN = 0.09;
/** Most an edge gives when pulled past its limit, in px. */
const GIVE = 10;
/** Distance from an edge where auto-scroll starts, in screen px. */
const SCROLL_EDGE = 44;
/** Auto-scroll speed at the very edge, in px per frame at 60fps. */
const SCROLL_MAX_SPEED = 14;
/** Below this height an event has one line. */
const COMPACT_HEIGHT = 40;
/** The least an event is drawn at, however short it is. */
const MIN_HEIGHT = 8;
/** Id of the event being drawn. */
const DRAFT = "event-drag-grid:draft";

/** Near-critical: things slide into place with no bounce past it. */
const glide = { type: "spring", stiffness: 520, damping: 42 } as const;

/** Presses that start on these belong to them. Links and buttons can still be dragged by. */
const NO_DRAG =
	"input, textarea, select, [contenteditable=''], [contenteditable=true], [data-event-no-drag]";

type Edge = "all" | "start" | "end" | "new";

/** Where an event is drawn. `x` and `w` count days, `top` and `end` minutes. */
interface Geometry {
	key: string;
	x: MotionValue<number>;
	w: MotionValue<number>;
	top: MotionValue<number>;
	end: MotionValue<number>;
	lean: MotionValue<number>;
	/** Where each value is heading. `null` while the pointer has it. */
	aim: Record<"x" | "w" | "top" | "end", number | null>;
}

interface Place {
	x: number;
	w: number;
	top: number;
	end: number;
}

/** The earliest and latest minute that is drawn. */
interface Limits {
	min: number;
	max: number;
}

interface Hold {
	/** Id of the event, or `DRAFT`. */
	id: string;
	edge: Edge;
	input: "pointer" | "keyboard";
	/** Where it lands if you let go now. */
	slot: EventGridSlot;
	refused: boolean;
	geometry: Geometry;
}

interface Press {
	/** Id of the event, or `DRAFT`. */
	id: string;
	edge: Edge;
	pointerId: number;
	touch: boolean;
	/** `spent`: cancelled with Escape while the button is still down. */
	phase: "pending" | "dragging" | "spent";
	startX: number;
	startY: number;
	x: number;
	y: number;
	/** From the held edge to the pointer, in minutes. */
	grab: number;
	/** Where a new event was started. */
	anchor: EventGridSlot | null;
	holdTimer?: ReturnType<typeof setTimeout>;
}

const clamp = (value: number, min: number, max: number) =>
	Math.min(Math.max(value, min), max);

const overlaps = (a: EventGridSlot, b: EventGridSlot) =>
	a.day === b.day && a.start < b.end && b.start < a.end;

const clock = (minutes: number) =>
	`${Math.floor(minutes / 60)}:${String(Math.round(minutes % 60)).padStart(2, "0")}`;

let serial = 0;
const createGeometry = (place: Place): Geometry => ({
	key: `event-${serial++}`,
	x: motionValue(place.x),
	w: motionValue(place.w),
	top: motionValue(place.top),
	end: motionValue(place.end),
	lean: motionValue(0),
	aim: { ...place },
});

/**
 * Side-by-side lanes for events that overlap. Lanes go by the order of the
 * array, not by start time, so an event keeps its side when another is dragged
 * past it, and nothing swaps places on drop.
 */
function layOut(items: (EventGridSlot & { id: string })[], days: string[]) {
	const places = new Map<string, Place>();
	days.forEach((day, dayIndex) => {
		const inDay = items.filter((item) => item.day === day);
		const lanes = new Map<string, number>();
		for (const item of inDay) {
			const taken = inDay
				.filter((other) => lanes.has(other.id) && overlaps(item, other))
				.map((other) => lanes.get(other.id));
			let lane = 0;
			while (taken.includes(lane)) lane++;
			lanes.set(item.id, lane);
		}
		const laneOf = (item: { id: string }) => lanes.get(item.id) ?? 0;

		// Events that touch each other, directly or through others, share widths.
		const byStart = [...inDay].sort((a, b) => a.start - b.start);
		let group: typeof inDay = [];
		let groupEnd = Number.NEGATIVE_INFINITY;
		const flush = () => {
			const count = Math.max(...group.map(laneOf)) + 1;
			for (const item of group) {
				const lane = laneOf(item);
				// Spread over the lanes to the side that are free at this time.
				let span = 1;
				while (
					lane + span < count &&
					!group.some(
						(other) => laneOf(other) === lane + span && overlaps(item, other),
					)
				)
					span++;
				places.set(item.id, {
					x: dayIndex + (lane / count) * DAY_SPAN,
					w: (span / count) * DAY_SPAN,
					top: item.start,
					end: item.end,
				});
			}
		};
		for (const item of byStart) {
			if (group.length && item.start >= groupEnd) {
				flush();
				group = [];
				groupEnd = Number.NEGATIVE_INFINITY;
			}
			group.push(item);
			groupEnd = Math.max(groupEnd, item.end);
		}
		if (group.length) flush();
	});
	return places;
}

/** Eats the click that follows a drag, so a drop never opens the event. */
const swallowClick = (event: MouseEvent) => {
	event.preventDefault();
	event.stopPropagation();
};

/** Everything around `element` that scrolls, innermost first. */
function scrollersOf(element: HTMLElement) {
	const found: Element[] = [];
	for (
		let node: HTMLElement | null = element;
		node && node !== document.body;
		node = node.parentElement
	) {
		const { overflowX, overflowY } = getComputedStyle(node);
		if (/auto|scroll/.test(overflowX + overflowY)) found.push(node);
	}
	if (document.scrollingElement) found.push(document.scrollingElement);
	return found;
}

/** Speed for a pointer at `at`, between `min` and `max`. 0 away from both edges. */
function edgeSpeed(
	at: number,
	start: number,
	min: number,
	max: number,
	dt: number,
) {
	const edge = Math.min(SCROLL_EDGE, (max - min) / 4);
	// Only towards an edge the pointer has moved to, so picking up an event
	// that already sits at the edge doesn't scroll by itself.
	const past =
		at < min + edge && at < start - 8
			? at - (min + edge)
			: at > max - edge && at > start + 8
				? at - (max - edge)
				: 0;
	const amount = Math.min(Math.abs(past) / edge, 1) ** 2;
	return Math.sign(past) * Math.ceil(amount * SCROLL_MAX_SPEED * (dt / 16.7));
}

export function EventDragGrid<T extends GridEvent>({
	days,
	events: eventsProp,
	defaultEvents,
	onEventsChange,
	createEvent,
	onEventClick,
	canPlace,
	renderEvent,
	startHour = 0,
	endHour = 24,
	step = 15,
	minDuration = step,
	defaultDuration = 60,
	hourHeight = 56,
	defaultScrollHour,
	now,
	formatTime = clock,
	disabled = false,
	createLabel = "New event",
	refusedLabel = "Not available",
	label = "Calendar",
	haptics = true,
	eventClassName,
	className,
	onDragStart,
	onContextMenu,
	...props
}: EventDragGridProps<T>) {
	const [internalEvents, setInternalEvents] = useState<T[]>(
		() => defaultEvents ?? [],
	);
	const events = eventsProp ?? internalEvents;
	const [hold, setHold] = useState<Hold | null>(null);
	/** The event last held. It stays on top while it settles. */
	const [topId, setTopId] = useState<string | null>(null);
	/** The event last tapped on a touch screen. It shows its handles. */
	const [tappedId, setTappedId] = useState<string | null>(null);
	/** Where the one tab stop is: an event id, or `new:` and a day id. */
	const [cursor, setCursor] = useState<string | null>(null);
	const [announcement, setAnnouncement] = useState("");
	const instructionsId = useId();

	const systemReduced = useReducedMotion();
	const configReduced = useReducedMotionConfig();
	const reducedMotion = Boolean(systemReduced || configReduced);
	const { trigger: haptic } = useWebHaptics();

	const from = startHour * 60;
	const to = endHour * 60;
	const pxPerMinute = hourHeight / 60;
	const dayIds = days.map(({ id }) => id);
	const canDraw = Boolean(createEvent) && !disabled;

	// Motion lives outside React, so it carries on through re-renders.
	const [geometries] = useState(() => new Map<string, Geometry>());

	const scrollerRef = useRef<HTMLDivElement>(null);
	const headerRef = useRef<HTMLDivElement>(null);
	const gutterRef = useRef<HTMLDivElement>(null);
	const areaRef = useRef<HTMLUListElement>(null);
	const targetRef = useRef<HTMLLIElement>(null);
	const buttonEls = useRef(new Map<string, HTMLButtonElement>());
	const pressRef = useRef<Press | null>(null);
	const frameRef = useRef({ id: 0, time: 0 });
	const focusRef = useRef<string | null>(null);

	const visible = events.filter(
		(event) =>
			dayIds.includes(event.day) && event.start < to && event.end > from,
	);
	/** The part of a slot inside the hours. An event can start before or end after them. */
	const inHours = ({ start, end }: { start: number; end: number }) => ({
		start: clamp(start, from, to),
		end: clamp(end, from, to),
	});
	const heightOf = (slot: EventGridSlot) => {
		const { start, end } = inHours(slot);
		return (end - start) * pxPerMinute;
	};
	/**
	 * How far an event is drawn, in minutes. One that runs past the hours is cut
	 * off there. The others only pass them by the give of a pulled edge.
	 */
	const limitsOf = (event: EventGridSlot): Limits => {
		const give = GIVE / pxPerMinute;
		const short = heightOf(event) < MIN_HEIGHT;
		return {
			min: event.start < from ? from : from - give,
			max: event.end > to || short ? to : to + give,
		};
	};
	// Lanes are worked out with the held event where it would land, so its
	// neighbours make room before you let go.
	const places = layOut(
		[
			...visible.map((event) =>
				event.id === hold?.id ? { ...hold.slot, id: event.id } : event,
			),
			...(hold?.id === DRAFT ? [{ ...hold.slot, id: DRAFT }] : []),
		],
		dayIds,
	);
	const geometryOf = (id: string) => {
		let geometry = geometries.get(id);
		if (!geometry) {
			geometry = createGeometry(
				places.get(id) ?? { x: 0, w: DAY_SPAN, top: from, end: from },
			);
			geometries.set(id, geometry);
		}
		return geometry;
	};

	const find = (id: string) => events.find((event) => event.id === id);
	const dayName = (id: string) => {
		const day = days.find((candidate) => candidate.id === id);
		return day ? (day.name ?? [day.label, day.detail].join(" ").trim()) : id;
	};
	const describe = (slot: EventGridSlot) =>
		`${dayName(slot.day)}, ${formatTime(slot.start)} to ${formatTime(slot.end)}`;
	const allowed = (slot: EventGridSlot, event: T | null) =>
		dayIds.includes(slot.day) && (canPlace?.(slot, event) ?? true);
	/** By day, then by time: the order of the DOM, Tab, and the arrow keys. */
	const ordered = [...visible].sort(
		(a, b) =>
			dayIds.indexOf(a.day) - dayIds.indexOf(b.day) ||
			a.start - b.start ||
			a.end - b.end,
	);

	const announce = (message: string) => {
		// Cleared first, so repeating the same text is still read out.
		setAnnouncement("");
		requestAnimationFrame(() => setAnnouncement(message));
	};

	/* --------------------------------- snapping -------------------------------- */

	/**
	 * Soft snapping. Near a slot the edge hardly follows the pointer, and it
	 * catches up quickly on the way to the next one. It is a plain function of
	 * the pointer, so it never lags behind.
	 */
	const soften = (raw: number, at: number) => {
		if (reducedMotion) return at;
		const off = (raw - at) / step;
		return at + off * Math.min(1, (2 * off) ** 2) * step;
	};
	/** The nearest slot between `min` and `max`, and where to draw the edge for now. */
	const snap = (raw: number, min: number, max: number, home?: number) => {
		const at =
			home !== undefined && Math.abs(raw - home) < step / 2
				? home
				: clamp(Math.round(raw / step) * step, min, max);
		const give = GIVE / pxPerMinute;
		const past = raw < min ? raw - min : raw > max ? raw - max : 0;
		if (!past) return { at, shown: soften(raw, at) };
		// Past the limit it gives a little, less and less.
		const pull = reducedMotion
			? 0
			: give * (1 - 1 / (Math.abs(past) / give + 1));
		return { at, shown: at + Math.sign(past) * pull };
	};
	/** The slot line before or after `time`. */
	const nextLine = (time: number, direction: number) =>
		direction > 0
			? (Math.floor(time / step) + 1) * step
			: (Math.ceil(time / step) - 1) * step;

	/** The pointer on the grid: which day, as a fraction, and which minute. */
	const pointAt = (clientX: number, clientY: number) => {
		const area = areaRef.current;
		if (!area) return { day: 0, minute: from };
		const box = area.getBoundingClientRect();
		const across = (clientX - box.left) / box.width;
		const rtl = getComputedStyle(area).direction === "rtl";
		return {
			day: (rtl ? 1 - across : across) * days.length,
			minute: from + ((clientY - box.top) / box.height) * (to - from),
		};
	};

	/* ----------------------------------- hold ---------------------------------- */

	const holdAt = (
		id: string,
		edge: Edge,
		input: Hold["input"],
		slot: EventGridSlot,
	) => {
		const geometry =
			id === DRAFT
				? createGeometry({
						x: Math.max(dayIds.indexOf(slot.day), 0),
						w: DAY_SPAN,
						top: slot.start,
						end: slot.end,
					})
				: geometryOf(id);
		setHold({
			id,
			edge,
			input,
			slot,
			refused: !allowed(slot, find(id) ?? null),
			geometry,
		});
		setTopId(id);
		if (haptics) void haptic("selection");
		return geometry;
	};

	const placeAt = (slot: EventGridSlot) => {
		if (!hold) return false;
		const refused = !allowed(slot, find(hold.id) ?? null);
		const moved =
			slot.day !== hold.slot.day ||
			slot.start !== hold.slot.start ||
			slot.end !== hold.slot.end;
		if (!moved && refused === hold.refused) return refused;
		if (moved && haptics) void haptic("selection");
		setHold({ ...hold, slot, refused });
		return refused;
	};

	/** Ends the hold. With no slot, or one that is refused, everything goes back. */
	const letGo = (slot: EventGridSlot | null) => {
		if (!hold) return;
		setHold(null);
		const { id, geometry } = hold;
		if (!reducedMotion) animate(geometry.lean, 0, glide);
		else geometry.lean.jump(0);

		if (id === DRAFT) {
			const created = slot && allowed(slot, null) ? createEvent?.(slot) : null;
			if (!created) {
				announce("Nothing added.");
				return;
			}
			// The drawn box becomes the event: same element, same motion.
			geometries.set(created.id, geometry);
			setTopId(created.id);
			setCursor(created.id);
			if (hold.input === "keyboard") focusRef.current = created.id;
			commit([...events, created], { type: "create", event: created });
			announce(`Added ${created.title}, ${describe(created)}.`);
			return;
		}

		const previous = find(id);
		if (!previous) return;
		if (hold.input === "keyboard") focusRef.current = id;
		const { day, start, end } = previous;
		if (
			!slot ||
			!allowed(slot, previous) ||
			(slot.day === day && slot.start === start && slot.end === end)
		) {
			announce(`${previous.title} is back on ${describe(previous)}.`);
			return;
		}
		const event = { ...previous, ...slot };
		const resized = slot.end - slot.start !== end - start;
		commit(
			events.map((other) => (other.id === id ? event : other)),
			{ type: resized ? "resize" : "move", event, previous },
		);
		announce(`${previous.title} is now ${describe(slot)}.`);
	};

	const commit = (next: T[], change: EventGridChange<T>) => {
		if (eventsProp === undefined) setInternalEvents(next);
		onEventsChange?.(next, change);
	};

	/* ------------------------------- pointer drag ------------------------------ */

	/** Draws the held event for the pointer, and returns where it would land. */
	const follow = (press: Press): EventGridSlot | null => {
		if (!hold) return null;
		const { geometry } = hold;
		const point = pointAt(press.x, press.y);
		const raw = point.minute - press.grab;
		const draw = (top: number, end: number) => {
			for (const [value, at] of [
				[geometry.top, top],
				[geometry.end, end],
			] as const) {
				value.stop();
				value.set(at);
			}
			geometry.aim.top = null;
			geometry.aim.end = null;
		};

		if (press.anchor) {
			// Drawing: one end stays where the press began, whichever way you pull.
			const { day, start: anchor } = press.anchor;
			if (raw >= anchor) {
				const least = anchor + minDuration;
				const end = snap(raw, least, to);
				draw(anchor, Math.max(end.shown, least));
				return { day, start: anchor, end: end.at };
			}
			const start = snap(raw, from, anchor);
			draw(start.shown, anchor + minDuration);
			return { day, start: start.at, end: anchor + minDuration };
		}

		const event = find(press.id);
		if (!event) return null;
		if (press.edge === "end") {
			// Some of it has to stay inside the hours, or it would be gone.
			const least = Math.min(
				Math.max(event.start, from) + minDuration,
				event.end,
			);
			const end = snap(raw, least, Math.max(to, event.end), event.end);
			draw(event.start, end.shown);
			return { day: event.day, start: event.start, end: end.at };
		}
		if (press.edge === "start") {
			const most = Math.max(Math.min(event.end, to) - minDuration, event.start);
			const start = snap(raw, Math.min(from, event.start), most, event.start);
			draw(start.shown, event.end);
			return { day: event.day, start: start.at, end: event.end };
		}

		const length = event.end - event.start;
		const start = snap(
			raw,
			Math.min(from, event.start),
			Math.max(to - length, event.start),
			event.start,
		);
		draw(start.shown, start.shown + length);
		let day = dayIds.indexOf(hold.slot.day);
		if (
			point.day < day - DAY_HYSTERESIS ||
			point.day > day + 1 + DAY_HYSTERESIS
		)
			day = clamp(Math.floor(point.day), 0, days.length - 1);
		// Inside its day it leans a little towards the pointer, but never off the grid.
		const lean = reducedMotion
			? 0
			: clamp(
					point.day - day - 0.5,
					day === 0 ? 0 : -0.7,
					day === days.length - 1 ? 0.5 : 0.7,
				) * LEAN;
		animate(geometry.lean, lean, glide);
		return { day: dayIds[day], start: start.at, end: start.at + length };
	};

	const autoScroll = (press: Press, dt: number) => {
		const scroller = scrollerRef.current;
		if (!scroller) return;
		for (const area of scrollersOf(scroller)) {
			let { left, top, right, bottom } =
				area === document.scrollingElement
					? {
							left: 0,
							top: 0,
							right: document.documentElement.clientWidth,
							bottom: document.documentElement.clientHeight,
						}
					: area.getBoundingClientRect();
			if (area === scroller) {
				// The day names and the hours stay on top of what scrolls.
				top += headerRef.current?.offsetHeight ?? 0;
				const gutter = gutterRef.current?.offsetWidth ?? 0;
				if (getComputedStyle(scroller).direction === "rtl") right -= gutter;
				else left += gutter;
			}
			const before = [area.scrollLeft, area.scrollTop];
			area.scrollBy({
				left:
					press.edge === "all"
						? edgeSpeed(press.x, press.startX, left, right, dt)
						: 0,
				top: edgeSpeed(press.y, press.startY, top, bottom, dt),
				behavior: "instant",
			});
			if (area.scrollLeft !== before[0] || area.scrollTop !== before[1]) return;
		}
	};

	const tick = (time: number) => {
		const press = pressRef.current;
		if (press?.phase !== "dragging") return;
		const dt = clamp(time - frameRef.current.time, 1, 50);
		frameRef.current.time = time;
		if (hold) {
			autoScroll(press, dt);
			const slot = follow(press);
			if (slot) placeAt(slot);
		}
		frameRef.current.id = requestAnimationFrame((next) =>
			latest.current.tick(next),
		);
	};

	const startDrag = (press: Press) => {
		const point = pointAt(press.startX, press.startY);
		if (press.id === DRAFT) {
			const day = clamp(Math.floor(point.day), 0, days.length - 1);
			const start = clamp(
				Math.floor(point.minute / step) * step,
				from,
				to - minDuration,
			);
			// A finger covers what it draws, so a long press starts with a full
			// event and stretches it from there.
			const length = press.touch ? defaultDuration : minDuration;
			const end = Math.min(start + length, to);
			press.anchor = { day: dayIds[day], start, end };
			press.grab = press.touch ? point.minute - end : 0;
			holdAt(DRAFT, "new", "pointer", press.anchor);
		} else {
			const event = find(press.id);
			if (!event) {
				endPress();
				return;
			}
			press.grab =
				point.minute - (press.edge === "end" ? event.end : event.start);
			const { day, start, end } = event;
			holdAt(press.id, press.edge, "pointer", { day, start, end });
		}
		press.phase = "dragging";
		frameRef.current.time = performance.now();
		cancelAnimationFrame(frameRef.current.id);
		frameRef.current.id = requestAnimationFrame((time) =>
			latest.current.tick(time),
		);
		// Captured only now: capturing on press would steal clicks from links.
		try {
			areaRef.current?.setPointerCapture(press.pointerId);
		} catch {
			// Synthetic pointers can't be captured. The window still hears them.
		}
		window.addEventListener("click", swallowClick, true);
	};

	const endPress = () => {
		const press = pressRef.current;
		if (!press) return;
		clearTimeout(press.holdTimer);
		cancelAnimationFrame(frameRef.current.id);
		pressRef.current = null;
		listeners.detach();
		// The click that follows a drag comes right after pointerup.
		setTimeout(() => window.removeEventListener("click", swallowClick, true));
	};

	const onPointerMove = (event: PointerEvent) => {
		const press = pressRef.current;
		if (!press || event.pointerId !== press.pointerId) return;
		if (!press.touch && event.buttons === 0) {
			// The button was released where the page couldn't see it.
			onPointerEnd(event);
			return;
		}
		press.x = event.clientX;
		press.y = event.clientY;
		if (press.phase !== "pending") return;
		const distance = Math.hypot(press.x - press.startX, press.y - press.startY);
		if (distance < DRAG_SLOP) return;
		// A touch that moves before the hold is up is a scroll, except on a handle.
		if (press.touch && press.holdTimer !== undefined) endPress();
		else startDrag(press);
	};

	const onPointerEnd = (event: PointerEvent) => {
		const press = pressRef.current;
		if (!press || event.pointerId !== press.pointerId) return;
		if (press.phase === "dragging") {
			if (event.type === "pointercancel") letGo(null);
			else {
				press.x = event.clientX;
				press.y = event.clientY;
				letGo(follow(press));
			}
		}
		endPress();
	};

	const onEscape = (event: globalThis.KeyboardEvent) => {
		const press = pressRef.current;
		if (event.key !== "Escape" || press?.phase !== "dragging") return;
		event.preventDefault();
		event.stopPropagation();
		press.phase = "spent";
		letGo(null);
	};

	const onPointerDown = (
		event: ReactPointerEvent<HTMLElement>,
		id: string,
		locked = false,
	) => {
		if (event.button !== 0 || !event.isPrimary) return;
		if (pressRef.current || hold) return;
		const target = event.target as Element;
		if (target.closest(NO_DRAG)) return;
		const touch = event.pointerType === "touch";
		if (id !== tappedId) setTappedId(null);
		if (locked || disabled || (id === DRAFT && !canDraw)) return;
		const handle = target.closest<HTMLElement>("[data-edge]")?.dataset.edge;
		// With a finger, the edges only stretch once a tap has shown the handles.
		const grabsEdge = handle && (!touch || id === tappedId);
		const press: Press = {
			id,
			edge: id === DRAFT ? "new" : grabsEdge ? (handle as Edge) : "all",
			pointerId: event.pointerId,
			touch,
			phase: "pending",
			startX: event.clientX,
			startY: event.clientY,
			x: event.clientX,
			y: event.clientY,
			grab: 0,
			anchor: null,
		};
		pressRef.current = press;
		if (touch && !grabsEdge) {
			press.holdTimer = setTimeout(() => {
				if (pressRef.current === press) latest.current.startDrag(press);
			}, TOUCH_HOLD_MS);
		}
		listeners.attach();
	};

	/* --------------------------------- keyboard -------------------------------- */

	const hasLock = (event: T) => disabled || Boolean(event.locked);

	const pickUp = (event: T) => {
		if (hasLock(event)) {
			announce(`${event.title} can't be moved.`);
			return;
		}
		const { day, start, end } = event;
		holdAt(event.id, "all", "keyboard", { day, start, end });
		announce(
			`Picked up ${event.title}, ${describe(event)}. Arrow keys move it, Shift and an arrow key changes the length. Space to drop, Escape to cancel.`,
		);
	};

	/** The first hole in a day that fits a new event. */
	const freeSlot = (day: string): EventGridSlot => {
		const length = Math.min(Math.max(defaultDuration, minDuration), to - from);
		const first = clamp(
			(defaultScrollHour ?? startHour) * 60,
			from,
			to - length,
		);
		for (let start = first; start + length <= to; start += step) {
			const slot = { day, start, end: start + length };
			if (!visible.some((event) => overlaps(event, slot))) return slot;
		}
		return { day, start: first, end: first + length };
	};

	const startNew = (day: string) => {
		const slot = freeSlot(day);
		holdAt(DRAFT, "new", "keyboard", slot);
		announce(
			`New event, ${describe(slot)}. Arrow keys move it, Shift and an arrow key changes the length. Space to add, Escape to cancel.`,
		);
	};

	const dropHeld = () => {
		if (!hold) return;
		if (hold.refused) announce(`${describe(hold.slot)}: ${refusedLabel}.`);
		else letGo(hold.slot);
	};

	const moveHeld = (sideways: number, vertical: number, stretch: boolean) => {
		if (!hold) return;
		const { slot } = hold;
		const event = find(hold.id);
		const next = { ...slot };
		if (stretch) {
			if (!vertical) return;
			next.end = clamp(
				nextLine(slot.end, vertical),
				Math.min(Math.max(slot.start, from) + minDuration, slot.end),
				Math.max(to, slot.end),
			);
		} else if (vertical) {
			const length = slot.end - slot.start;
			next.start = clamp(
				nextLine(slot.start, vertical),
				Math.min(from, event?.start ?? from),
				Math.max(to - length, slot.start),
			);
			next.end = next.start + length;
		} else {
			const index = dayIds.indexOf(slot.day) + sideways;
			next.day = dayIds[clamp(index, 0, days.length - 1)];
		}
		const refused = placeAt(next);
		announce(`${describe(next)}${refused ? `. ${refusedLabel}` : ""}.`);
	};

	/** Arrow keys walk through a day, ending at its "New event" button, and across days. */
	const stops = days.map(({ id }) => [
		...ordered.filter((event) => event.day === id).map((event) => event.id),
		...(canDraw ? [`new:${id}`] : []),
	]);
	const tabStop =
		cursor !== null && stops.some((day) => day.includes(cursor))
			? cursor
			: stops.flat()[0];

	const moveFocus = (key: string, sideways: number, vertical: number) => {
		let day = stops.findIndex((keys) => keys.includes(key));
		const at = stops[day]?.indexOf(key) ?? 0;
		let next: string | undefined;
		if (vertical) {
			next = stops[day]?.[clamp(at + vertical, 0, stops[day].length - 1)];
		} else {
			do day += sideways;
			while (stops[day] && !stops[day].length);
			const keys = stops[day];
			if (!keys) return;
			// The event nearest in time, not the one with the same position.
			const start = find(key)?.start;
			const near = keys
				.map((id) => ({ id, start: find(id)?.start }))
				.filter((item) => item.start !== undefined);
			if (start === undefined || !near.length) next = keys.at(-1);
			else
				next = near.reduce((best, item) =>
					Math.abs((item.start ?? 0) - start) <
					Math.abs((best.start ?? 0) - start)
						? item
						: best,
				).id;
		}
		if (next) buttonEls.current.get(next)?.focus();
	};

	const onKeyDown = (
		event: KeyboardEvent<HTMLButtonElement>,
		key: string,
		press: (key: "Enter" | " ") => void,
	) => {
		if (event.altKey || event.ctrlKey || event.metaKey) return;
		const area = areaRef.current;
		const rtl = area && getComputedStyle(area).direction === "rtl" ? -1 : 1;
		const go = (sideways: number, vertical: number) => {
			if (hold) moveHeld(sideways, vertical, event.shiftKey);
			else moveFocus(key, sideways, vertical);
		};
		switch (event.key) {
			case "ArrowUp":
				go(0, -1);
				break;
			case "ArrowDown":
				go(0, 1);
				break;
			case "ArrowLeft":
				go(-rtl, 0);
				break;
			case "ArrowRight":
				go(rtl, 0);
				break;
			case "Home":
			case "End":
				if (hold) return;
				moveFocus(
					key,
					0,
					event.key === "Home"
						? Number.NEGATIVE_INFINITY
						: Number.POSITIVE_INFINITY,
				);
				break;
			case "Escape":
				if (!hold) return;
				event.stopPropagation();
				letGo(null);
				break;
			case "Enter":
			case " ":
				// Holding the key down must not pick up and drop over and over.
				if (event.repeat || pressRef.current) break;
				if (hold) dropHeld();
				else press(event.key);
				break;
			default:
				return;
		}
		event.preventDefault();
	};

	/** Space clicks a button when it comes up, and its press was already used. */
	const onKeyUp = (event: KeyboardEvent) => {
		if (event.key === " ") event.preventDefault();
	};

	const onBlur = (event: { currentTarget: Element }) => {
		if (hold?.input !== "keyboard") return;
		// Switching windows blurs too, but focus is still on the button then.
		if (document.activeElement === event.currentTarget) return;
		letGo(hold.id === DRAFT ? null : hold.slot);
	};

	const onEventPress = (event: ReactMouseEvent, item: T) => {
		if (event.detail > 0) {
			if ((event.nativeEvent as PointerEvent).pointerType === "touch")
				setTappedId(item.id);
			onEventClick?.(item);
			return;
		}
		// Screen readers click without a pointer or a key.
		if (hold) dropHeld();
		else if (onEventClick) onEventClick(item);
		else pickUp(item);
	};

	/* -------------------------------- lifecycle -------------------------------- */

	// The frame loop and window listeners outlive a render, so they go through
	// this to reach the current one.
	const handlers = { tick, startDrag, onPointerMove, onPointerEnd, onEscape };
	const latest = useRef(handlers);
	const [listeners] = useState(() => {
		const move = (event: PointerEvent) => latest.current.onPointerMove(event);
		const end = (event: PointerEvent) => latest.current.onPointerEnd(event);
		const key = (event: globalThis.KeyboardEvent) =>
			latest.current.onEscape(event);
		return {
			attach: () => {
				window.addEventListener("pointermove", move);
				window.addEventListener("pointerup", end);
				window.addEventListener("pointercancel", end);
				window.addEventListener("keydown", key, true);
			},
			detach: () => {
				window.removeEventListener("pointermove", move);
				window.removeEventListener("pointerup", end);
				window.removeEventListener("pointercancel", end);
				window.removeEventListener("keydown", key, true);
			},
		};
	});

	useLayoutEffect(() => {
		latest.current = handlers;

		if (hold) {
			// The data can change while an event is held.
			const event = find(hold.id);
			const gone = hold.id !== DRAFT && (!event || hasLock(event));
			const dayGone = !dayIds.includes(hold.slot.day);
			if (gone || (hold.id === DRAFT && !canDraw)) {
				if (pressRef.current) pressRef.current.phase = "spent";
				hold.geometry.lean.jump(0);
				setHold(null);
			} else if (dayGone) {
				if (pressRef.current) pressRef.current.phase = "spent";
				letGo(null);
			} else placeAt(hold.slot);
		}

		// Send everything that isn't under the pointer to its place.
		const byPointer = hold?.input === "pointer" ? hold.id : null;
		for (const [id, place] of places) {
			const geometry = id === DRAFT ? hold?.geometry : geometryOf(id);
			if (!geometry) continue;
			for (const name of ["x", "w", "top", "end"] as const) {
				if (id === byPointer && (name === "top" || name === "end")) continue;
				if (geometry.aim[name] === place[name]) continue;
				geometry.aim[name] = place[name];
				if (reducedMotion) geometry[name].jump(place[name]);
				else
					animate(geometry[name], place[name], {
						...glide,
						restDelta: name === "x" || name === "w" ? 0.001 : 0.1,
					});
			}
		}
		for (const id of geometries.keys())
			if (!places.has(id)) geometries.delete(id);

		if (focusRef.current !== null) {
			const button = buttonEls.current.get(focusRef.current);
			focusRef.current = null;
			// Leave focus alone if the event took it for something inside itself.
			if (button && !button.parentElement?.contains(document.activeElement))
				button.focus({ preventScroll: true });
		}
	});

	const heldByKeys = hold?.input === "keyboard" ? hold.slot : null;
	const targetKey = heldByKeys && Object.values(heldByKeys).join();
	useLayoutEffect(() => {
		const target = targetRef.current;
		if (!targetKey || !target) return;
		// The hours stay on top of what scrolls, and their width depends on the labels.
		target.style.scrollMarginInlineStart = `${(gutterRef.current?.offsetWidth ?? 0) + 4}px`;
		target.scrollIntoView({
			block: "nearest",
			inline: "nearest",
			behavior: "instant",
		});
	}, [targetKey]);

	const firstScroll = useRef(
		((defaultScrollHour ?? startHour) - startHour) * hourHeight,
	);
	useLayoutEffect(() => {
		if (scrollerRef.current && firstScroll.current > 0)
			scrollerRef.current.scrollTop = firstScroll.current;
	}, []);

	useEffect(() => {
		const area = areaRef.current;
		// Once a touch has picked something up, the page must not scroll under it.
		const holdPage = (event: TouchEvent) => {
			if (pressRef.current?.phase === "dragging") event.preventDefault();
		};
		area?.addEventListener("touchmove", holdPage, { passive: false });
		return () => area?.removeEventListener("touchmove", holdPage);
	}, []);

	useEffect(() => {
		const frame = frameRef.current;
		return () => {
			listeners.detach();
			clearTimeout(pressRef.current?.holdTimer);
			pressRef.current = null;
			cancelAnimationFrame(frame.id);
			window.removeEventListener("click", swallowClick, true);
		};
	}, [listeners]);

	/* ---------------------------------- render --------------------------------- */

	// Full hours strictly inside the grid. The first and last are its edges.
	const hours: number[] = [];
	for (let hour = Math.floor(startHour) + 1; hour < endHour; hour++)
		hours.push(hour);
	const heldColor =
		hold?.id === DRAFT
			? "var(--event-drag-grid-draft)"
			: hold
				? find(hold.id)?.color
				: undefined;
	// An edge outside the hours has no place among them. The event still shows its time.
	const marksStart =
		hold !== null && hold.edge !== "end" && hold.slot.start >= from;
	const marksEnd =
		hold !== null &&
		hold.edge !== "start" &&
		hold.slot.end <= to &&
		// Too close together, only the first one fits.
		(!marksStart || heightOf(hold.slot) > 15);
	const heldTimes = [
		marksStart && { time: hold.slot.start, value: hold.geometry.top },
		marksEnd && { time: hold.slot.end, value: hold.geometry.end },
	].filter((item) => item !== false);
	const heldLimits = hold
		? limitsOf(find(hold.id) ?? hold.slot)
		: { min: from, max: to };
	const draft = hold?.id === DRAFT ? hold : null;
	const draftCompact = draft !== null && heightOf(draft.slot) < COMPACT_HEIGHT;

	// The hours are as wide as their longest label, also one with minutes that
	// only shows while an event is held. CSS does the measuring, so the width is
	// right in the server's HTML too.
	const labels = new Set<string>();
	for (let time = from; time <= to; time += 30) labels.add(formatTime(time));
	const longest = Math.max(...[...labels].map((text) => text.length));
	const hoursWidth = (
		<span className="invisible block h-0 overflow-hidden whitespace-nowrap ps-1.5 pe-2 font-medium text-[11px] tabular-nums">
			{[...labels]
				.filter((text) => text.length === longest)
				.map((text) => (
					<span key={text} className="block">
						{text}
					</span>
				))}
		</span>
	);
	const daysMinWidth = `calc(${days.length} * var(--event-drag-grid-day-min))`;
	const boxProps = { from, pxPerMinute, dayCount: days.length };
	const dayStyle = (index: number): CSSProperties => ({
		insetInlineStart: `${(index / days.length) * 100}%`,
		width: `${100 / days.length}%`,
	});

	return (
		<div
			role="group"
			aria-label={label}
			data-slot="event-drag-grid"
			data-holding={hold?.edge}
			className={cn(
				"relative isolate flex w-full flex-col overflow-hidden rounded-xl border bg-background text-foreground text-sm [--event-drag-grid-color:var(--muted-foreground)] [--event-drag-grid-day-min:6.5rem] [--event-drag-grid-draft:var(--event-drag-grid-color)] [--event-drag-grid-gutter:3.25rem]",
				className,
			)}
			onDragStart={(event) => {
				// A native drag of a link or image would cancel the pointer.
				if (pressRef.current) event.preventDefault();
				onDragStart?.(event);
			}}
			onContextMenu={(event) => {
				// A long press opens a menu on Android, mid-drag.
				if (pressRef.current?.touch) event.preventDefault();
				onContextMenu?.(event);
			}}
			{...props}
		>
			<div
				ref={scrollerRef}
				data-slot="event-drag-grid-scroller"
				className="relative min-h-0 flex-1 overflow-auto overscroll-x-contain [scrollbar-width:thin]"
			>
				<div className="w-max min-w-full">
					<div
						ref={headerRef}
						aria-hidden
						data-slot="event-drag-grid-header"
						className="sticky top-0 z-30 flex border-b bg-background"
					>
						<div className="sticky start-0 z-10 min-w-(--event-drag-grid-gutter) shrink-0 bg-background">
							{hoursWidth}
						</div>
						{/* Long day names are cut off, so they must not widen the grid. */}
						<div
							style={{ minWidth: daysMinWidth }}
							className="flex flex-1 contain-inline-size"
						>
							{days.map((day) => (
								<div
									key={day.id}
									data-slot="event-drag-grid-day"
									data-today={day.today || undefined}
									data-over={hold?.slot.day === day.id || undefined}
									className="group/day flex h-10 min-w-0 flex-1 basis-0 items-center gap-1.5 border-s px-2 text-[13px] text-muted-foreground transition-colors duration-150 data-over:text-foreground data-today:text-foreground"
								>
									<span className="max-w-full shrink-0 truncate font-medium">
										{day.label}
									</span>
									{day.detail && (
										<span className="truncate tabular-nums group-data-today/day:rounded-md group-data-today/day:bg-foreground group-data-today/day:px-1.5 group-data-today/day:text-background">
											{day.detail}
										</span>
									)}
								</div>
							))}
						</div>
					</div>

					<div className="flex">
						<div
							ref={gutterRef}
							aria-hidden
							data-slot="event-drag-grid-hours"
							className="pointer-events-none sticky start-0 z-20 min-w-(--event-drag-grid-gutter) shrink-0 whitespace-nowrap bg-background text-[11px] text-muted-foreground tabular-nums"
						>
							{hoursWidth}
							{hours.map((hour) => (
								<span
									key={hour}
									data-near={
										heldTimes.some(
											({ time }) =>
												Math.abs(time - hour * 60) * pxPerMinute < 14,
										) || undefined
									}
									style={{ top: (hour - startHour) * hourHeight }}
									className="absolute end-2 -translate-y-1/2 leading-none transition-opacity duration-150 data-near:opacity-0"
								>
									{formatTime(hour * 60)}
								</span>
							))}
							{heldTimes.map(({ time, value }, index) => (
								<TimeTag
									key={index}
									value={value}
									from={from}
									to={to}
									pxPerMinute={pxPerMinute}
								>
									{formatTime(time)}
								</TimeTag>
							))}
						</div>

						<ul
							ref={areaRef}
							aria-label={`${label} events`}
							data-slot="event-drag-grid-area"
							style={{
								height: (endHour - startHour) * hourHeight,
								minWidth: daysMinWidth,
							}}
							onPointerDown={(event) => {
								const target = event.target as Element;
								if (!target.closest("[data-slot=event-drag-grid-event]"))
									onPointerDown(event, DRAFT);
							}}
							className={cn(
								"relative flex-1 select-none list-none [-webkit-touch-callout:none]",
								hold?.input === "pointer" &&
									(hold.edge === "all"
										? "cursor-grabbing"
										: "cursor-ns-resize"),
							)}
						>
							<li
								aria-hidden
								role="presentation"
								className="pointer-events-none absolute inset-0"
							>
								{hours.map((hour) => (
									<span
										key={hour}
										style={{ top: (hour - startHour) * hourHeight }}
										className="absolute inset-x-0 border-t"
									/>
								))}
								{days.map((day, index) => (
									<span
										key={day.id}
										data-over={hold?.slot.day === day.id || undefined}
										style={{
											...dayStyle(index),
											// The slots themselves, only while there is something to snap.
											backgroundImage: `repeating-linear-gradient(to bottom, var(--border) 0 1px, transparent 1px ${step * pxPerMinute}px)`,
										}}
										className="absolute inset-y-0 opacity-0 transition-opacity duration-200 data-over:opacity-60"
									/>
								))}
								{days.map((day, index) => (
									<span
										key={day.id}
										style={dayStyle(index)}
										className="absolute inset-y-0 border-s"
									/>
								))}
								{heldTimes.map(({ value }, index) => (
									<GuideLine
										key={index}
										value={value}
										x={hold?.geometry.x}
										color={heldColor}
										limits={heldLimits}
										{...boxProps}
									/>
								))}
							</li>

							{ordered.map((event) => {
								const held = hold?.id === event.id;
								const { day, start, end } = held ? hold.slot : event;
								const state: EventGridEventState = {
									day,
									start,
									end,
									held,
									refused: held && hold.refused,
									compact: heightOf({ day, start, end }) < COMPACT_HEIGHT,
								};
								const geometry = geometryOf(event.id);
								const locked = hasLock(event);
								return (
									<EventBox
										key={geometry.key}
										geometry={geometry}
										state={state}
										limits={limitsOf(event)}
										cutStart={start < from}
										cutEnd={end > to}
										edge={held ? hold.edge : null}
										onTop={topId === event.id}
										tapped={tappedId === event.id && !locked}
										locked={locked}
										striped={Boolean(event.locked)}
										color={event.color}
										className={eventClassName}
										onPointerDown={(press) =>
											onPointerDown(press, event.id, locked)
										}
										{...boxProps}
									>
										<button
											ref={(element) => {
												if (element) buttonEls.current.set(event.id, element);
												else buttonEls.current.delete(event.id);
											}}
											type="button"
											data-slot="event-drag-grid-grip"
											// The live region reads the new times. This stays put while held.
											aria-label={`${event.title}, ${describe(event)}`}
											aria-describedby={locked ? undefined : instructionsId}
											aria-pressed={locked ? undefined : held}
											tabIndex={tabStop === event.id ? 0 : -1}
											onFocus={() => setCursor(event.id)}
											onBlur={onBlur}
											onClick={(press) => onEventPress(press, event)}
											onKeyDown={(press) =>
												onKeyDown(press, event.id, (key) => {
													if (key === "Enter" && onEventClick)
														onEventClick(event);
													else pickUp(event);
												})
											}
											onKeyUp={onKeyUp}
											className="absolute inset-0 cursor-[inherit] scroll-mt-12 rounded-[inherit] outline-none focus-visible:outline-2 focus-visible:outline-ring focus-visible:outline-solid focus-visible:-outline-offset-2"
										/>
										<div className="pointer-events-none relative h-full overflow-hidden rounded-[inherit] [&_:is(a,button,input,select,textarea,[tabindex])]:pointer-events-auto">
											{renderEvent ? (
												renderEvent(event, state)
											) : (
												<EventText
													title={event.title}
													compact={state.compact}
													time={
														state.refused
															? refusedLabel
															: state.compact
																? formatTime(start)
																: `${formatTime(start)}\u00a0– ${formatTime(end)}`
													}
												/>
											)}
										</div>
									</EventBox>
								);
							})}

							{draft && (
								<EventBox
									key={draft.geometry.key}
									geometry={draft.geometry}
									state={{
										...draft.slot,
										held: true,
										refused: draft.refused,
										compact: draftCompact,
									}}
									limits={limitsOf(draft.slot)}
									edge="new"
									onTop
									focused={draft.input === "keyboard"}
									color="var(--event-drag-grid-draft)"
									className={eventClassName}
									aria-hidden
									{...boxProps}
								>
									<EventText
										title={draft.refused ? refusedLabel : createLabel}
										compact={draftCompact}
										time={
											draftCompact
												? formatTime(draft.slot.start)
												: `${formatTime(draft.slot.start)}\u00a0– ${formatTime(draft.slot.end)}`
										}
									/>
								</EventBox>
							)}

							{canDraw &&
								days.map((day, index) => {
									const slot = freeSlot(day.id);
									const key = `new:${day.id}`;
									return (
										<li
											key={key}
											style={{
												...dayStyle(index),
												top: (slot.start - from) * pxPerMinute,
												height: (slot.end - slot.start) * pxPerMinute,
											}}
											className="pointer-events-none absolute p-px pe-2"
										>
											<button
												ref={(element) => {
													if (element) buttonEls.current.set(key, element);
													else buttonEls.current.delete(key);
												}}
												type="button"
												data-slot="event-drag-grid-new"
												aria-label={`${createLabel}, ${dayName(day.id)}`}
												tabIndex={tabStop === key ? 0 : -1}
												onFocus={() => setCursor(key)}
												onBlur={onBlur}
												onClick={() => (hold ? dropHeld() : startNew(day.id))}
												onKeyDown={(press) =>
													onKeyDown(press, key, () => startNew(day.id))
												}
												onKeyUp={onKeyUp}
												className={cn(
													"flex h-full w-full scroll-mt-12 items-start rounded-md bg-background px-1.5 py-1 text-start font-medium text-xs opacity-0 outline-none focus-visible:opacity-100 focus-visible:outline-2 focus-visible:outline-ring focus-visible:outline-solid",
													hold && "focus-visible:opacity-0",
												)}
											>
												<span className="truncate">{createLabel}</span>
											</button>
										</li>
									);
								})}

							{now &&
								dayIds.includes(now.day) &&
								from <= now.time &&
								now.time <= to && (
									<li
										aria-hidden
										role="presentation"
										data-slot="event-drag-grid-now"
										style={{
											...dayStyle(dayIds.indexOf(now.day)),
											// The dot stays inside at the last minute.
											top: Math.min(
												(now.time - from) * pxPerMinute,
												(to - from) * pxPerMinute - 4,
											),
										}}
										className="pointer-events-none absolute z-[15] h-px bg-red-500 before:absolute before:-start-[3px] before:-top-[3px] before:size-[7px] before:rounded-full before:bg-red-500"
									/>
								)}

							{heldByKeys && (
								<li
									ref={targetRef}
									aria-hidden
									role="presentation"
									style={{
										...dayStyle(dayIds.indexOf(heldByKeys.day)),
										top: (inHours(heldByKeys).start - from) * pxPerMinute,
										height: heightOf(heldByKeys),
									}}
									className="pointer-events-none absolute scroll-mt-14 scroll-mb-3"
								/>
							)}
						</ul>
					</div>
				</div>
			</div>

			<span id={instructionsId} hidden>
				Press Space to pick up the event. Move it with the arrow keys, change
				its length with Shift and an arrow key, press Space to drop it or Escape
				to cancel.
			</span>
			<span role="status" aria-live="polite" className="sr-only">
				{announcement}
			</span>
		</div>
	);
}

interface BoxProps {
	from: number;
	pxPerMinute: number;
	dayCount: number;
}

function EventBox({
	geometry,
	state,
	limits,
	cutStart = false,
	cutEnd = false,
	edge,
	onTop,
	tapped = false,
	locked = false,
	striped = false,
	focused = false,
	color,
	from,
	pxPerMinute,
	dayCount,
	className,
	children,
	...props
}: BoxProps & {
	geometry: Geometry;
	state: EventGridEventState;
	limits: Limits;
	/** It starts before the hours, so its real edge isn't here to grab. */
	cutStart?: boolean;
	/** It ends after the hours. */
	cutEnd?: boolean;
	/** The part that is held, if any. */
	edge: Edge | null;
	onTop: boolean;
	tapped?: boolean;
	locked?: boolean;
	striped?: boolean;
	focused?: boolean;
	color?: string;
	className?: string;
	children: ReactNode;
	onPointerDown?: (event: ReactPointerEvent<HTMLElement>) => void;
	"aria-hidden"?: boolean;
}) {
	const start = useTransform(
		() => `${((geometry.x.get() + geometry.lean.get()) / dayCount) * 100}%`,
	);
	const width = useTransform(
		() => `calc(${(geometry.w.get() / dayCount) * 100}% - 2px)`,
	);
	/** From the top of the grid, in px. */
	const span = () => {
		const least = (limits.min - from) * pxPerMinute;
		const most = (limits.max - from) * pxPerMinute;
		const y = clamp(
			(geometry.top.get() - from) * pxPerMinute,
			least,
			most - MIN_HEIGHT - 1,
		);
		const bottom = Math.min((geometry.end.get() - from) * pxPerMinute, most);
		return { y, height: Math.max(bottom - y - 1, MIN_HEIGHT) };
	};
	const top = useTransform(() => `${span().y + 1}px`);
	const height = useTransform(() => `${span().height}px`);

	return (
		<motion.li
			data-slot="event-drag-grid-event"
			data-held={edge ?? undefined}
			data-refused={state.refused || undefined}
			data-locked={striped || undefined}
			data-tapped={tapped || undefined}
			data-cut-start={cutStart || undefined}
			data-cut-end={cutEnd || undefined}
			style={
				{
					insetInlineStart: start,
					width,
					top,
					height,
					"--event": color ?? "var(--event-drag-grid-color)",
				} as MotionStyle
			}
			className={cn(
				"group/event absolute ms-px rounded-md text-[color-mix(in_oklab,var(--event)_45%,var(--foreground))] transition-[background-color,box-shadow,scale] duration-150 ease-out [--event-fill:15%] dark:[--event-fill:26%]",
				"bg-[color-mix(in_oklab,var(--event)_var(--event-fill),var(--background))] ring-1 ring-[color-mix(in_oklab,var(--event)_22%,transparent)] ring-inset",
				!locked && "cursor-grab",
				striped &&
					"bg-[repeating-linear-gradient(135deg,transparent_0_5px,color-mix(in_oklab,var(--event)_9%,transparent)_5px_10px)]",
				// Square where it goes on outside the hours.
				cutStart && "origin-top rounded-t-none",
				cutEnd && "origin-bottom rounded-b-none",
				onTop ? "z-10" : "z-[1]",
				edge &&
					"shadow-[0_8px_20px_-6px_rgb(0_0_0/0.28)] ring-[color-mix(in_oklab,var(--event)_70%,transparent)] [--event-fill:26%] dark:shadow-[0_8px_20px_-6px_rgb(0_0_0/0.8)] dark:[--event-fill:40%]",
				edge === "all" && "cursor-grabbing motion-safe:scale-[1.02]",
				(edge === "start" || edge === "end") && "cursor-ns-resize",
				state.refused && "ring-destructive [--event:var(--destructive)]!",
				focused && "outline-2 outline-ring outline-solid -outline-offset-2",
				className,
			)}
			{...props}
		>
			{children}
			{!locked &&
				edge !== "new" &&
				(["start", "end"] as const)
					.filter((side) => !(side === "start" ? cutStart : cutEnd))
					.map((side) => (
						<span
							key={side}
							aria-hidden
							data-edge={side}
							data-slot="event-drag-grid-handle"
							className={cn(
								"group/handle absolute inset-x-0 flex h-[min(8px,30%)] cursor-ns-resize justify-center",
								// Fingers get a knob, and a much larger area around it.
								"group-data-tapped/event:h-9 group-data-tapped/event:touch-none",
								side === "start"
									? "top-0 items-start group-data-tapped/event:-top-6 group-data-tapped/event:items-end group-data-tapped/event:pb-[7px]"
									: "bottom-0 items-end group-data-tapped/event:-bottom-6 group-data-tapped/event:items-start group-data-tapped/event:pt-[7px]",
								edge === "all" && "cursor-[inherit]",
							)}
						>
							<span
								className={cn(
									"my-[2px] h-[3px] w-5 max-w-1/2 rounded-full bg-[color-mix(in_oklab,var(--event)_70%,var(--foreground))] opacity-0 transition-opacity duration-150",
									"group-hover/handle:opacity-70",
									edge === side && "opacity-100",
									"group-data-tapped/event:my-0 group-data-tapped/event:size-2.5 group-data-tapped/event:opacity-100 group-data-tapped/event:ring-2 group-data-tapped/event:ring-background",
								)}
							/>
						</span>
					))}
		</motion.li>
	);
}

function EventText({
	title,
	time,
	compact,
}: {
	title: string;
	time: string;
	compact: boolean;
}) {
	return (
		<span
			className={cn(
				"flex h-full px-1.5 text-xs",
				compact
					? "items-center gap-1.5 leading-none"
					: "flex-col py-1 leading-4",
			)}
		>
			<span
				className={cn(
					"font-medium",
					compact ? "truncate py-0.5" : "line-clamp-3 shrink-0 break-words",
				)}
			>
				{title}
			</span>
			<span className={cn("tabular-nums opacity-80", compact && "truncate")}>
				{time}
			</span>
		</span>
	);
}

/** The exact time of a held edge, among the hours. */
function TimeTag({
	value,
	from,
	to,
	pxPerMinute,
	children,
}: {
	value: MotionValue<number>;
	from: number;
	to: number;
	pxPerMinute: number;
	children: ReactNode;
}) {
	// At the very top and bottom it stays inside the grid.
	const top = useTransform(
		() =>
			`${clamp((value.get() - from) * pxPerMinute, 8, (to - from) * pxPerMinute - 8)}px`,
	);
	return (
		<motion.span
			data-slot="event-drag-grid-time"
			style={{ top }}
			className="absolute end-2 -translate-y-1/2 font-medium text-foreground leading-none starting:opacity-0 transition-opacity duration-150"
		>
			{children}
		</motion.span>
	);
}

/** From the time in the margin to the held edge. */
function GuideLine({
	value,
	x,
	color,
	limits,
	from,
	pxPerMinute,
	dayCount,
}: BoxProps & {
	value: MotionValue<number>;
	x?: MotionValue<number>;
	color?: string;
	limits: Limits;
}) {
	const top = useTransform(
		() =>
			`${(clamp(value.get(), limits.min, limits.max) - from) * pxPerMinute}px`,
	);
	const width = useTransform(() => `${((x?.get() ?? 0) / dayCount) * 100}%`);
	return (
		<motion.span
			data-slot="event-drag-grid-guide"
			style={
				{
					top,
					width,
					"--event": color ?? "var(--event-drag-grid-color)",
				} as MotionStyle
			}
			className="absolute start-0 h-px bg-[color-mix(in_oklab,var(--event)_55%,transparent)] starting:opacity-0 transition-opacity duration-150"
		/>
	);
}
