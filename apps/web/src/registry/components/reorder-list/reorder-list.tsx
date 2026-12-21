"use client";

import { GripVerticalIcon } from "lucide-react";
import {
	type AnimationPlaybackControls,
	animate,
	type MotionValue,
	motion,
	motionValue,
	useReducedMotion,
	useReducedMotionConfig,
	useTransform,
	useVelocity,
} from "motion/react";
import {
	type ComponentProps,
	type FocusEvent,
	type KeyboardEvent,
	type ReactNode,
	type PointerEvent as ReactPointerEvent,
	useCallback,
	useEffect,
	useId,
	useLayoutEffect,
	useRef,
	useState,
} from "react";
import { useWebHaptics } from "web-haptics/react";

import { cn } from "@/lib/utils";

export type ReorderId = string | number;

export interface ReorderItemState {
	/** Position of the row in the list as rendered, from 0. */
	index: number;
	/** The row is lifted: held by the pointer or picked up with the keyboard. */
	lifted: boolean;
	/** The row can't be moved (other rows can still pass it). */
	disabled: boolean;
}

export interface ReorderDetail<T> {
	/** The items in their new order. */
	items: T[];
	/** Id of the row that moved. */
	id: ReorderId;
	/** Index the row started at. */
	from: number;
	/** Index the row was dropped at. */
	to: number;
}

export interface ReorderListProps<T>
	extends Omit<ComponentProps<"ul">, "children" | "onChange"> {
	/** The items, in order (controlled). Update them from `onReorder`. */
	items?: T[];
	/** The items on mount (uncontrolled). */
	defaultItems?: T[];
	/** A stable, unique id for each item. */
	getId: (item: T) => ReorderId;
	/** Content of a row. The list draws the row surface and its drag handle. */
	renderItem: (item: T, state: ReorderItemState) => ReactNode;
	/** Accessible name of a row, used for its handle and announcements. Defaults to the id. */
	getLabel?: (item: T) => string;
	/** Called once per drop that changes the order, with the new ids in order. Not called when a row lands where it started. */
	onReorder?: (ids: ReorderId[], detail: ReorderDetail<T>) => void;
	/** Rows that can't be picked up. Other rows still move past them. */
	isItemDisabled?: (item: T) => boolean;
	/** Disables reordering for the whole list. */
	disabled?: boolean;
	/** Where a press starts a drag: anywhere on the row, or only on its handle. On touch, the row body needs a short hold first so the page still scrolls. */
	dragFrom?: "row" | "handle";
	/** Side of the row the drag handle sits on. */
	handlePosition?: "start" | "end";
	/** Accessible name of the list. */
	label?: string;
	/** Light haptic tap each time the lifted row crosses into a new slot (where supported). */
	haptics?: boolean;
	/** Class for each row surface. */
	rowClassName?: string;
}

/** Lifted rows scale to this. */
const LIFT_SCALE = 1.02;
/** Max tilt of the lifted row, in degrees. */
const MAX_TILT = 3;
/** Degrees of tilt per px/s of vertical drag speed, before the grab-side factor. */
const TILT_PER_VELOCITY = 0.006;
/** Time constant of the tilt following the drag speed, in ms. */
const TILT_SMOOTHING_MS = 70;
/** Window of pointer samples used for the drag speed. */
const VELOCITY_WINDOW_MS = 80;
/** Max vertical squash of a row that is pushed out of the way. */
const MAX_SQUASH = 0.06;
/** Row speed (px/s) at which the squash reaches its max. */
const SQUASH_VELOCITY = 1400;
/** Movement before a mouse press on the row body becomes a drag. */
const DRAG_SLOP = 4;
/** Hold on the row body before a touch drag starts, so swipes still scroll the page. */
const TOUCH_HOLD_MS = 260;
/** Distance from a scroll container's edge where auto-scroll starts, in screen px. */
const AUTOSCROLL_EDGE = 48;
/** Auto-scroll speed at the very edge, in px per frame at 60fps. */
const AUTOSCROLL_MAX_SPEED = 16;
const HAPTIC_THROTTLE_MS = 50;
/** How far a row can be pulled past the ends of the list, before resistance. */
const OVERDRAG_RESISTANCE = 0.25;

/** Near-critical spring (ratio ~0.97): rows glide into their slot with no bounce past it. */
const slotSpring = { type: "spring", stiffness: 380, damping: 38 } as const;
const liftIn = { duration: 0.16, ease: [0.25, 1, 0.5, 1] } as const;

const INTERACTIVE =
	"input, textarea, select, button, a[href], [contenteditable=''], [contenteditable=true], [data-reorder-no-drag]";

/** Per-row motion state. Lives outside React so a row keeps its motion through re-renders and reorders. */
interface RowMotion {
	y: MotionValue<number>;
	lift: MotionValue<number>;
	rotate: MotionValue<number>;
	/** Last target offset handed to `y`, so a drag only retargets rows whose slot changed. */
	target: number;
	yAnimation?: AnimationPlaybackControls;
	liftAnimation?: AnimationPlaybackControls;
	rotateAnimation?: AnimationPlaybackControls;
}

interface Slot {
	id: ReorderId;
	top: number;
	height: number;
}

interface PointerDrag {
	id: ReorderId;
	pointerId: number;
	/** "pending" until the slop or the touch hold is passed. */
	phase: "pending" | "dragging";
	startClientX: number;
	startClientY: number;
	clientY: number;
	/** The row's `y` when it was grabbed, so a grab mid-settle starts where the row is. */
	startY: number;
	/** Rows in layout order at grab time, in unscaled list px. */
	slots: Slot[];
	gap: number;
	from: number;
	to: number;
	/** -1..1: where across the row it was grabbed. Picks the tilt direction. */
	side: number;
	/** Screen px per list px (the list may sit inside a CSS zoom or scale). */
	scale: number;
	scroller: HTMLElement | null;
	startScroll: number;
	samples: { t: number; y: number }[];
	holdTimer?: ReturnType<typeof setTimeout>;
	frame?: number;
	lastFrame: number;
}

interface KeyboardLift {
	id: ReorderId;
	from: number;
	/** Order before the pickup, so Escape can put everything back. */
	origin: ReorderId[];
}

const clamp = (value: number, min: number, max: number) =>
	Math.min(Math.max(value, min), max);

function move<T>(list: T[], from: number, to: number) {
	const next = list.slice();
	const [item] = next.splice(from, 1);
	next.splice(to, 0, item);
	return next;
}

function scrollParent(element: HTMLElement | null) {
	for (let node = element; node && node !== document.body; ) {
		const { overflowY } = getComputedStyle(node);
		if (
			(overflowY === "auto" || overflowY === "scroll") &&
			node.scrollHeight > node.clientHeight
		)
			return node;
		node = node.parentElement;
	}
	return null;
}

export function ReorderList<T>({
	items: itemsProp,
	defaultItems,
	getId,
	renderItem,
	getLabel,
	onReorder,
	isItemDisabled,
	disabled = false,
	dragFrom = "row",
	handlePosition = "end",
	label = "Reorderable list",
	haptics = true,
	rowClassName,
	className,
	...props
}: ReorderListProps<T>) {
	const [internalItems, setInternalItems] = useState<T[]>(
		() => defaultItems ?? [],
	);
	const baseItems = itemsProp ?? internalItems;
	/** Order while a row is picked up with the keyboard; arrows move it before the drop commits. */
	const [draft, setDraft] = useState<ReorderId[] | null>(null);
	const [liftedId, setLiftedId] = useState<ReorderId | null>(null);
	const [announcement, setAnnouncement] = useState("");

	const byId = new Map(baseItems.map((item) => [getId(item), item]));
	const baseIds = baseItems.map(getId);
	const ids =
		draft &&
		draft.length === baseIds.length &&
		draft.every((id) => byId.has(id))
			? draft
			: baseIds;
	const count = ids.length;

	const systemReduced = useReducedMotion();
	const configReduced = useReducedMotionConfig();
	const reducedMotion = Boolean(systemReduced || configReduced);
	const { trigger: haptic } = useWebHaptics();
	const lastHapticRef = useRef(0);

	const instructionsId = useId();
	const listRef = useRef<HTMLUListElement>(null);
	const rowsRef = useRef(new Map<ReorderId, HTMLLIElement>());
	const handlesRef = useRef(new Map<ReorderId, HTMLButtonElement>());
	const motionsRef = useRef(new Map<ReorderId, RowMotion>());
	const dragRef = useRef<PointerDrag | null>(null);
	const keyboardRef = useRef<KeyboardLift | null>(null);
	/** Visual tops captured right before an order change; the next layout effect animates from them. */
	const flipRef = useRef<Map<ReorderId, number> | null>(null);
	const idsRef = useRef(ids);
	idsRef.current = ids;

	const rowMotion = useCallback((id: ReorderId) => {
		let row = motionsRef.current.get(id);
		if (!row) {
			row = {
				y: motionValue(0),
				lift: motionValue(0),
				rotate: motionValue(0),
				target: 0,
			};
			motionsRef.current.set(id, row);
		}
		return row;
	}, []);

	const labelOf = (id: ReorderId) => {
		const item = byId.get(id);
		return item !== undefined && getLabel ? getLabel(item) : String(id);
	};
	const isDisabled = (id: ReorderId) => {
		if (disabled) return true;
		const item = byId.get(id);
		return item !== undefined && Boolean(isItemDisabled?.(item));
	};

	const announce = (message: string) => {
		// Re-set even when the text repeats so screen readers read it again.
		setAnnouncement("");
		requestAnimationFrame(() => setAnnouncement(message));
	};

	const tap = () => {
		if (!haptics) return;
		const now = performance.now();
		if (now - lastHapticRef.current < HAPTIC_THROTTLE_MS) return;
		lastHapticRef.current = now;
		void haptic("selection");
	};

	const moveY = (row: RowMotion, to: number, velocity?: number) => {
		row.target = to;
		row.yAnimation?.stop();
		if (reducedMotion) {
			row.y.set(to);
			row.yAnimation = undefined;
			return;
		}
		row.yAnimation = animate(row.y, to, {
			...slotSpring,
			velocity: velocity ?? row.y.getVelocity(),
			restDelta: 0.5,
		});
	};

	const setLift = (row: RowMotion, lifted: boolean) => {
		row.liftAnimation?.stop();
		if (reducedMotion) {
			row.lift.set(lifted ? 1 : 0);
			return;
		}
		// Lift in quickly; set down on the slot spring so the shadow and scale
		// land together with the row.
		row.liftAnimation = animate(
			row.lift,
			lifted ? 1 : 0,
			lifted ? liftIn : slotSpring,
		);
	};

	const settleRotate = (row: RowMotion) => {
		row.rotateAnimation?.stop();
		if (reducedMotion) row.rotate.set(0);
		else row.rotateAnimation = animate(row.rotate, 0, slotSpring);
	};

	/** Remembers where every row is on screen, before an order change moves them in the DOM. */
	const captureFlip = () => {
		const tops = new Map<ReorderId, number>();
		for (const [id, element] of rowsRef.current) {
			tops.set(id, element.offsetTop + rowMotion(id).y.get());
		}
		flipRef.current = tops;
	};

	/** FLIP: rows start at their old place on screen and spring into the new layout. */
	const applyFlip = () => {
		const tops = flipRef.current;
		if (!tops) return;
		flipRef.current = null;
		for (const [id, element] of rowsRef.current) {
			const before = tops.get(id);
			if (before === undefined) continue;
			const row = rowMotion(id);
			const velocity = row.y.getVelocity();
			row.yAnimation?.stop();
			row.y.set(before - element.offsetTop);
			moveY(row, 0, velocity);
		}
	};

	// Runs after every commit: picks up a captured FLIP once the new order is in the DOM.
	useLayoutEffect(() => {
		applyFlip();
		// Forget the motion of rows that are gone.
		for (const [id, row] of motionsRef.current) {
			if (rowsRef.current.has(id)) continue;
			row.yAnimation?.stop();
			row.liftAnimation?.stop();
			row.rotateAnimation?.stop();
			motionsRef.current.delete(id);
		}
		const lifted = keyboardRef.current;
		if (lifted) {
			const handle = handlesRef.current.get(lifted.id);
			if (handle && document.activeElement !== handle)
				handle.focus({ preventScroll: true });
		}
	});

	const commit = (
		next: ReorderId[],
		id: ReorderId,
		from: number,
		to: number,
	) => {
		const nextItems = next.flatMap((key) => {
			const item = byId.get(key);
			return item === undefined ? [] : [item];
		});
		if (itemsProp === undefined) setInternalItems(nextItems);
		onReorder?.(next, { items: nextItems, id, from, to });
		// A controlled parent that keeps the old order: rows glide back to it.
		requestAnimationFrame(() => applyFlip());
	};

	const positionText = (index: number) => `position ${index + 1} of ${count}`;

	/* ------------------------------ pointer drag ------------------------------ */

	const updateDrag = (drag: PointerDrag) => {
		const row = rowMotion(drag.id);
		const slot = drag.slots[drag.from];
		const scrolled = drag.scroller
			? drag.scroller.scrollTop - drag.startScroll
			: 0;
		let y = drag.startY + (drag.clientY - drag.startClientY) / drag.scale;
		y += scrolled;

		// Pull past the ends with resistance instead of a hard stop.
		const first = drag.slots[0];
		const last = drag.slots[drag.slots.length - 1];
		const minY = first.top - slot.top;
		const maxY = last.top + last.height - (slot.top + slot.height);
		if (y < minY) y = minY - (minY - y) * OVERDRAG_RESISTANCE;
		if (y > maxY) y = maxY + (y - maxY) * OVERDRAG_RESISTANCE;
		row.yAnimation?.stop();
		row.y.set(y);

		// The drop slot: how many other rows have their middle above the lifted row's middle.
		const middle = slot.top + y + slot.height / 2;
		let to = 0;
		for (const other of drag.slots) {
			if (other.id !== drag.id && other.top + other.height / 2 < middle) to++;
		}
		if (to === drag.to) return;
		drag.to = to;
		tap();

		const order = move(
			drag.slots.map((s) => s.id),
			drag.from,
			to,
		);
		// Lay the draft order out from the top with each row's own height, so
		// mixed heights reflow without overlap.
		let top = first.top;
		for (const id of order) {
			const original = drag.slots.find((s) => s.id === id);
			if (!original) continue;
			if (id !== drag.id) {
				const other = rowMotion(id);
				const offset = top - original.top;
				if (other.target !== offset) moveY(other, offset);
			} else {
				rowMotion(id).target = top - original.top;
			}
			top += original.height + drag.gap;
		}
	};

	const tick = (now: number) => {
		const drag = dragRef.current;
		if (drag?.phase !== "dragging") return;
		const dt = Math.min(now - drag.lastFrame, 50);
		drag.lastFrame = now;

		// Auto-scroll when the pointer nears the edge of a scroll container.
		if (drag.scroller) {
			const rect = drag.scroller.getBoundingClientRect();
			const fromTop = drag.clientY - rect.top;
			const fromBottom = rect.bottom - drag.clientY;
			let speed = 0;
			if (fromTop < AUTOSCROLL_EDGE)
				speed = -(1 - Math.max(fromTop, 0) / AUTOSCROLL_EDGE);
			else if (fromBottom < AUTOSCROLL_EDGE)
				speed = 1 - Math.max(fromBottom, 0) / AUTOSCROLL_EDGE;
			if (speed !== 0) {
				const before = drag.scroller.scrollTop;
				drag.scroller.scrollTop +=
					speed * speed * Math.sign(speed) * AUTOSCROLL_MAX_SPEED * (dt / 16.7);
				if (drag.scroller.scrollTop !== before) updateDrag(drag);
			}
		}

		// Tilt follows the drag speed, leaning from the side it was grabbed.
		if (!reducedMotion) {
			const cutoff = now - VELOCITY_WINDOW_MS;
			while (drag.samples.length > 1 && drag.samples[0].t < cutoff)
				drag.samples.shift();
			const first = drag.samples[0];
			const last = drag.samples[drag.samples.length - 1];
			const span = Math.max(now - first.t, 16);
			const velocity = (((last.y - first.y) / span) * 1000) / drag.scale;
			const target = clamp(
				velocity * TILT_PER_VELOCITY * drag.side,
				-MAX_TILT,
				MAX_TILT,
			);
			const row = rowMotion(drag.id);
			const k = 1 - Math.exp(-dt / TILT_SMOOTHING_MS);
			row.rotate.set(row.rotate.get() + (target - row.rotate.get()) * k);
		}

		drag.frame = requestAnimationFrame(tick);
	};

	const startDragging = (drag: PointerDrag) => {
		drag.phase = "dragging";
		const row = rowMotion(drag.id);
		row.rotateAnimation?.stop();
		setLift(row, true);
		setLiftedId(drag.id);
		tap();
		drag.lastFrame = performance.now();
		drag.frame = requestAnimationFrame(tick);
	};

	const endDrag = (drag: PointerDrag, cancelled: boolean) => {
		window.removeEventListener("pointermove", onWindowPointerMove);
		window.removeEventListener("pointerup", onWindowPointerUp);
		window.removeEventListener("pointercancel", onWindowPointerCancel);
		clearTimeout(drag.holdTimer);
		if (drag.frame !== undefined) cancelAnimationFrame(drag.frame);
		dragRef.current = null;
		if (drag.phase !== "dragging") return;

		const row = rowMotion(drag.id);
		setLiftedId(null);
		setLift(row, false);
		settleRotate(row);
		const to = cancelled ? drag.from : drag.to;

		if (to === drag.from) {
			// Back to where it started: no reorder, everything returns home.
			for (const slot of drag.slots) moveY(rowMotion(slot.id), 0);
			if (drag.to !== drag.from || cancelled) announce("Cancelled.");
			return;
		}
		const order = move(
			drag.slots.map((s) => s.id),
			drag.from,
			to,
		);
		captureFlip();
		commit(order, drag.id, drag.from, to);
		announce(`Moved ${labelOf(drag.id)} to ${positionText(to)}.`);
	};

	// The window listeners read the latest closure through this ref.
	const handlersRef = useRef({
		move: (_event: PointerEvent) => {},
		end: (_event: PointerEvent, _cancelled: boolean) => {},
	});
	handlersRef.current = {
		move: (event) => {
			const drag = dragRef.current;
			if (!drag || event.pointerId !== drag.pointerId) return;
			drag.clientY = event.clientY;
			if (drag.phase === "pending") {
				const distance = Math.hypot(
					event.clientX - drag.startClientX,
					event.clientY - drag.startClientY,
				);
				if (distance < DRAG_SLOP) return;
				// A touch that moves before the hold is a scroll, not a drag.
				if (drag.holdTimer !== undefined) {
					endDrag(drag, true);
					return;
				}
				startDragging(drag);
			}
			drag.samples.push({ t: performance.now(), y: event.clientY });
			updateDrag(drag);
		},
		end: (event, cancelled) => {
			const drag = dragRef.current;
			if (!drag || event.pointerId !== drag.pointerId) return;
			endDrag(drag, cancelled);
		},
	};
	const onWindowPointerMove = useCallback(
		(event: PointerEvent) => handlersRef.current.move(event),
		[],
	);
	const onWindowPointerUp = useCallback(
		(event: PointerEvent) => handlersRef.current.end(event, false),
		[],
	);
	const onWindowPointerCancel = useCallback(
		(event: PointerEvent) => handlersRef.current.end(event, true),
		[],
	);

	// While a touch drag is live, stop the page from scrolling under it.
	useEffect(() => {
		const list = listRef.current;
		if (!list) return;
		const block = (event: TouchEvent) => {
			if (dragRef.current?.phase === "dragging") event.preventDefault();
		};
		list.addEventListener("touchmove", block, { passive: false });
		return () => list.removeEventListener("touchmove", block);
	}, []);

	useEffect(
		() => () => {
			const drag = dragRef.current;
			if (drag) {
				clearTimeout(drag.holdTimer);
				if (drag.frame !== undefined) cancelAnimationFrame(drag.frame);
			}
			window.removeEventListener("pointermove", onWindowPointerMove);
			window.removeEventListener("pointerup", onWindowPointerUp);
			window.removeEventListener("pointercancel", onWindowPointerCancel);
		},
		[onWindowPointerMove, onWindowPointerUp, onWindowPointerCancel],
	);

	const onRowPointerDown = (
		event: ReactPointerEvent<HTMLLIElement>,
		id: ReorderId,
	) => {
		if (event.button !== 0 || dragRef.current || keyboardRef.current) return;
		if (isDisabled(id)) return;
		const target = event.target as HTMLElement;
		const onHandle = Boolean(target.closest("[data-slot=reorder-list-handle]"));
		if (!onHandle && (dragFrom === "handle" || target.closest(INTERACTIVE)))
			return;

		const list = listRef.current;
		const element = rowsRef.current.get(id);
		if (!list || !element) return;
		const order = idsRef.current;
		const slots = order.map((key) => {
			const node = rowsRef.current.get(key);
			return {
				id: key,
				top: node?.offsetTop ?? 0,
				height: node?.offsetHeight ?? 0,
			};
		});
		const from = order.indexOf(id);
		const scale = list.getBoundingClientRect().height / list.offsetHeight || 1;
		const gap = Number.parseFloat(getComputedStyle(list).rowGap) || 0;
		const rect = element.getBoundingClientRect();
		const side = clamp(
			(event.clientX - (rect.left + rect.width / 2)) / (rect.width / 2),
			-1,
			1,
		);
		const scroller = scrollParent(list);
		const row = rowMotion(id);
		// Grabbing mid-settle: pick the row up where it is now.
		row.yAnimation?.stop();

		const drag: PointerDrag = {
			id,
			pointerId: event.pointerId,
			phase: "pending",
			startClientX: event.clientX,
			startClientY: event.clientY,
			clientY: event.clientY,
			startY: row.y.get(),
			slots,
			gap,
			from,
			to: from,
			side: Math.abs(side) < 0.6 ? (side < 0 ? -0.6 : 0.6) : side,
			scale,
			scroller,
			startScroll: scroller?.scrollTop ?? 0,
			samples: [{ t: performance.now(), y: event.clientY }],
			lastFrame: performance.now(),
		};
		dragRef.current = drag;

		if (onHandle || event.pointerType === "mouse") {
			// The handle is touch-action: none, so it lifts right away.
			if (onHandle) {
				event.preventDefault();
				startDragging(drag);
			}
		} else {
			drag.holdTimer = setTimeout(() => {
				drag.holdTimer = undefined;
				if (dragRef.current === drag) startDragging(drag);
			}, TOUCH_HOLD_MS);
		}
		try {
			event.currentTarget.setPointerCapture(event.pointerId);
		} catch {
			// Synthetic pointers can't be captured; window listeners still follow them.
		}
		window.addEventListener("pointermove", onWindowPointerMove);
		window.addEventListener("pointerup", onWindowPointerUp);
		window.addEventListener("pointercancel", onWindowPointerCancel);
	};

	/* ---------------------------- keyboard reorder ---------------------------- */

	const pickUp = (id: ReorderId) => {
		const from = idsRef.current.indexOf(id);
		keyboardRef.current = { id, from, origin: idsRef.current };
		setDraft(idsRef.current);
		setLiftedId(id);
		setLift(rowMotion(id), true);
		tap();
		announce(
			`Picked up ${labelOf(id)}, ${positionText(from)}. Use the up and down arrow keys to move it, Space or Enter to drop, Escape to cancel.`,
		);
	};

	const moveTo = (to: number) => {
		const lifted = keyboardRef.current;
		if (!lifted) return;
		const current = idsRef.current;
		const from = current.indexOf(lifted.id);
		const next = clamp(to, 0, current.length - 1);
		if (next === from) return;
		captureFlip();
		setDraft(move(current, from, next));
		tap();
		announce(`Moved to ${positionText(next)}.`);
	};

	const drop = (cancelled: boolean) => {
		const lifted = keyboardRef.current;
		if (!lifted) return;
		keyboardRef.current = null;
		const current = idsRef.current;
		const to = cancelled ? lifted.from : current.indexOf(lifted.id);
		captureFlip();
		setDraft(null);
		setLiftedId(null);
		setLift(rowMotion(lifted.id), false);
		if (cancelled) {
			announce(
				`Cancelled. ${labelOf(lifted.id)} returned to ${positionText(lifted.from)}.`,
			);
			return;
		}
		if (to !== lifted.from) commit(current, lifted.id, lifted.from, to);
		announce(`Dropped ${labelOf(lifted.id)} at ${positionText(to)}.`);
	};

	const onHandleKeyDown = (
		event: KeyboardEvent<HTMLButtonElement>,
		id: ReorderId,
	) => {
		if (event.altKey || event.ctrlKey || event.metaKey) return;
		const lifted = keyboardRef.current;
		if (!lifted) {
			if (event.key === " " || event.key === "Enter") {
				event.preventDefault();
				if (!dragRef.current) pickUp(id);
			}
			return;
		}
		const index = idsRef.current.indexOf(lifted.id);
		switch (event.key) {
			case "ArrowUp":
				event.preventDefault();
				moveTo(index - 1);
				break;
			case "ArrowDown":
				event.preventDefault();
				moveTo(index + 1);
				break;
			case "Home":
				event.preventDefault();
				moveTo(0);
				break;
			case "End":
				event.preventDefault();
				moveTo(idsRef.current.length - 1);
				break;
			case " ":
			case "Enter":
				event.preventDefault();
				drop(false);
				break;
			case "Escape":
				event.preventDefault();
				event.stopPropagation();
				drop(true);
				break;
			case "Tab":
				drop(false);
				break;
		}
	};

	const onHandleBlur = (event: FocusEvent<HTMLButtonElement>) => {
		const handle = event.currentTarget;
		// React moves the focused row in the DOM on each step; that can blur it
		// for a moment. Only a real focus change drops the row.
		requestAnimationFrame(() => {
			if (keyboardRef.current && document.activeElement !== handle) drop(false);
		});
	};

	return (
		<>
			<ul
				ref={listRef}
				aria-label={label}
				data-slot="reorder-list"
				data-lifted={liftedId !== null || undefined}
				className={cn("relative flex flex-col gap-2", className)}
				{...props}
			>
				{ids.map((id, index) => {
					const item = byId.get(id) as T;
					const rowDisabled = isDisabled(id);
					return (
						<ReorderRow
							key={id}
							motionState={rowMotion(id)}
							lifted={liftedId === id}
							disabled={rowDisabled}
							reducedMotion={reducedMotion}
							dragFrom={dragFrom}
							handlePosition={handlePosition}
							handleLabel={`Reorder ${labelOf(id)}`}
							instructionsId={instructionsId}
							className={rowClassName}
							rowRef={(element) => {
								if (element) rowsRef.current.set(id, element);
								else rowsRef.current.delete(id);
							}}
							handleRef={(element) => {
								if (element) handlesRef.current.set(id, element);
								else handlesRef.current.delete(id);
							}}
							onPointerDown={(event) => onRowPointerDown(event, id)}
							onHandleKeyDown={(event) => onHandleKeyDown(event, id)}
							onHandleBlur={onHandleBlur}
						>
							{renderItem(item, {
								index,
								lifted: liftedId === id,
								disabled: rowDisabled,
							})}
						</ReorderRow>
					);
				})}
			</ul>
			<span id={instructionsId} hidden>
				Press Space or Enter to pick up. Use the up and down arrow keys to move,
				Space or Enter to drop, Escape to cancel.
			</span>
			<span role="status" aria-live="polite" className="sr-only">
				{announcement}
			</span>
		</>
	);
}

interface ReorderRowProps {
	children: ReactNode;
	motionState: RowMotion;
	lifted: boolean;
	disabled: boolean;
	reducedMotion: boolean;
	dragFrom: "row" | "handle";
	handlePosition: "start" | "end";
	handleLabel: string;
	instructionsId: string;
	className?: string;
	rowRef: (element: HTMLLIElement | null) => void;
	handleRef: (element: HTMLButtonElement | null) => void;
	onPointerDown: (event: ReactPointerEvent<HTMLLIElement>) => void;
	onHandleKeyDown: (event: KeyboardEvent<HTMLButtonElement>) => void;
	onHandleBlur: (event: FocusEvent<HTMLButtonElement>) => void;
}

function ReorderRow({
	children,
	motionState,
	lifted,
	disabled,
	reducedMotion,
	dragFrom,
	handlePosition,
	handleLabel,
	instructionsId,
	className,
	rowRef,
	handleRef,
	onPointerDown,
	onHandleKeyDown,
	onHandleBlur,
}: ReorderRowProps) {
	const { y, lift, rotate } = motionState;
	const velocity = useVelocity(y);
	// Rows pushed out of the way squash with their speed; the lifted row
	// scales up instead.
	const squash = useTransform(() =>
		reducedMotion
			? 0
			: (1 - lift.get()) *
				Math.min(Math.abs(velocity.get()) / SQUASH_VELOCITY, 1) *
				MAX_SQUASH,
	);
	const liftScale = reducedMotion ? 0 : LIFT_SCALE - 1;
	const scaleY = useTransform(() => 1 + lift.get() * liftScale - squash.get());
	const scaleX = useTransform(
		() => 1 + lift.get() * liftScale + squash.get() * 0.4,
	);
	const zIndex = useTransform(() => (lift.get() > 0.001 ? 2 : 0));

	const handle = (
		<button
			ref={handleRef}
			type="button"
			data-slot="reorder-list-handle"
			aria-label={handleLabel}
			aria-roledescription="sortable"
			aria-describedby={instructionsId}
			aria-pressed={lifted}
			disabled={disabled}
			onKeyDown={onHandleKeyDown}
			onBlur={onHandleBlur}
			className={cn(
				"flex size-8 shrink-0 cursor-grab touch-none items-center justify-center rounded-md text-muted-foreground/70 outline-none transition-colors duration-150",
				"hover:bg-muted hover:text-foreground active:cursor-grabbing",
				"focus-visible:text-foreground focus-visible:outline-2 focus-visible:outline-ring focus-visible:outline-solid focus-visible:outline-offset-1",
				"aria-pressed:bg-muted aria-pressed:text-foreground",
				"disabled:cursor-not-allowed disabled:opacity-40 disabled:hover:bg-transparent",
			)}
		>
			<GripVerticalIcon aria-hidden className="size-4" />
		</button>
	);

	return (
		<motion.li
			ref={rowRef}
			data-slot="reorder-list-item"
			data-lifted={lifted || undefined}
			data-disabled={disabled || undefined}
			onPointerDown={onPointerDown}
			style={{ y, rotate, scaleX, scaleY, zIndex }}
			className={cn(
				"group/reorder relative flex select-none items-center gap-2 rounded-xl border bg-card py-1.5 text-card-foreground [-webkit-touch-callout:none]",
				handlePosition === "end" ? "ps-3 pe-1.5" : "ps-1.5 pe-3",
				dragFrom === "row" &&
					!disabled &&
					"cursor-grab data-lifted:cursor-grabbing",
				disabled && "bg-muted/40 text-muted-foreground",
				className,
			)}
		>
			{/* The lift shadow fades in on its own layer: cheaper than animating box-shadow. */}
			<motion.span
				aria-hidden
				style={{ opacity: lift }}
				className="pointer-events-none absolute -inset-px rounded-[inherit] border border-foreground/10 shadow-[0_12px_28px_-10px_rgb(0_0_0/0.28),0_3px_8px_-3px_rgb(0_0_0/0.12)] dark:border-foreground/15 dark:shadow-[0_14px_32px_-10px_rgb(0_0_0/0.8),0_3px_8px_-3px_rgb(0_0_0/0.5)]"
			/>
			{handlePosition === "start" && handle}
			<div className="relative min-w-0 flex-1">{children}</div>
			{handlePosition === "end" && handle}
		</motion.li>
	);
}
