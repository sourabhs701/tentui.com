"use client";

import {
	type AnimationPlaybackControls,
	animate,
	type MotionValue,
	motion,
	motionValue,
	useMotionTemplate,
	useReducedMotion,
	useReducedMotionConfig,
	useTransform,
} from "motion/react";
import {
	type ComponentProps,
	type FocusEvent,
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

export interface KanbanColumn<T> {
	/** A stable id, unique on the board. */
	id: string;
	/** Name shown in the header and read by screen readers. */
	title: string;
	/** The cards, from top to bottom. */
	cards: T[];
	/** Most cards the column takes (a WIP limit). A full column refuses more. */
	limit?: number;
}

export interface KanbanPlace {
	/** Id of the column. */
	columnId: string;
	/** Position in the column, from 0. */
	index: number;
}

export interface KanbanMove<T> {
	/** The card that moved. */
	card: T;
	/** Where it was. */
	from: KanbanPlace;
	/** Where it is now. */
	to: KanbanPlace;
}

export interface KanbanCardState {
	/** This is the copy in the air: held, or on its way down. */
	lifted: boolean;
	/** The card can't be moved. */
	disabled: boolean;
	/** Id of the column the card is in. */
	columnId: string;
}

export interface KanbanColumnState {
	/** Cards in the column, counting the one held over it. */
	count: number;
	/** `over` while a held card would land here, `refused` while the column won't take it. */
	state: "idle" | "over" | "refused";
}

export interface KanbanLiftProps<T>
	extends Omit<ComponentProps<"div">, "children"> {
	/** The columns and their cards (controlled). Update them from `onColumnsChange`. */
	columns?: KanbanColumn<T>[];
	/** The columns on mount (uncontrolled). */
	defaultColumns?: KanbanColumn<T>[];
	/** Called once per drop that moves a card, with the new columns and what moved. */
	onColumnsChange?: (columns: KanbanColumn<T>[], move: KanbanMove<T>) => void;
	/** A stable id for each card, unique on the board. */
	getCardId: (card: T) => string;
	/** Content of a card. The board draws the card surface around it. */
	renderCard: (card: T, state: KanbanCardState) => ReactNode;
	/** Accessible name of a card, used for its button and announcements. Defaults to the id. */
	getCardLabel?: (card: T) => string;
	/** Return `false` to keep a card out of a column. Checked on top of the column's `limit`. */
	canDrop?: (card: T, column: KanbanColumn<T>) => boolean;
	/** Cards that can't be picked up. Other cards still move around them. */
	isCardDisabled?: (card: T) => boolean;
	/** Turns off moving cards on the whole board. */
	disabled?: boolean;
	/** Replaces the column header (title and count). */
	renderHeader?: (
		column: KanbanColumn<T>,
		state: KanbanColumnState,
	) => ReactNode;
	/** Content under the cards of a column, such as an "Add card" button. */
	renderFooter?: (column: KanbanColumn<T>) => ReactNode;
	/** Shown in a column with no cards. */
	emptyMessage?: ReactNode;
	/** Accessible name of the board. */
	label?: string;
	/** Light haptic tap when a card lifts and each time its slot moves (where supported). */
	haptics?: boolean;
	/** Class for each column. */
	columnClassName?: string;
	/** Class for the list of cards in a column. Give it a max height and `overflow-y-auto` to scroll long columns. */
	listClassName?: string;
	/** Class for each card surface. */
	cardClassName?: string;
}

/** A held card scales to this. */
const LIFT_SCALE = 1.03;
/** How far below a held card its shadow falls, in px. */
const SHADOW_DROP = 14;
/** Rest angle of a card held by its very edge, in degrees. Held by the middle it hangs level. */
const DROOP = 2.4;
/** Degrees of swing per px/s of sideways speed. */
const SWING_PER_VELOCITY = 0.009;
const MAX_SWING = 7;
/** Time constant for smoothing the sideways speed, in ms. */
const VELOCITY_SMOOTHING_MS = 45;
/** The swing is a loose spring, so a card that stops swings past level once. */
const SWING_LOOSE = { stiffness: 190, damping: 13 };
/** Much tighter on the way down, so the card is level when it lands. */
const SWING_LANDING = { stiffness: 520, damping: 40 };
/** Movement before a mouse press becomes a drag. */
const DRAG_SLOP = 4;
/** Hold before a touch lifts a card, so swipes still scroll. */
const TOUCH_HOLD_MS = 220;
/** A new slot must be this much closer than the current one, so a still hand can't flicker between two. */
const SLOT_HYSTERESIS = 6;
/** Distance from an edge where auto-scroll starts, in screen px. */
const SCROLL_EDGE = 48;
/** Auto-scroll speed at the very edge, in px per frame at 60fps. */
const SCROLL_MAX_SPEED = 16;

/** Near-critical: cards glide into place with no bounce past it. */
const glide = {
	type: "spring",
	stiffness: 380,
	damping: 38,
	restDelta: 0.3,
} as const;
const liftIn = { duration: 0.18, ease: [0.23, 1, 0.32, 1] } as const;

/** Presses that start on these belong to them. Links and buttons can still be dragged by. */
const NO_DRAG =
	"input, textarea, select, [contenteditable=''], [contenteditable=true], [data-kanban-no-drag]";

const CARD_SURFACE =
	"rounded-xl border bg-card p-3 text-card-foreground text-sm";

interface Lift {
	id: string;
	/** `held` until it is let go, then `settling` until it lands. */
	phase: "held" | "settling";
	input: "pointer" | "keyboard";
	/** Where the slot is. The index doesn't count the held card. */
	to: KanbanPlace;
	/** Column under the card that won't take it. */
	refusedBy: string | null;
	/** Height of the slot. */
	height: number;
	/** The point the card hangs from, in card px. */
	grip: { x: number; y: number };
}

interface Press {
	id: string;
	pointerId: number;
	touch: boolean;
	/** `spent`: cancelled with Escape while the button is still down. */
	phase: "pending" | "dragging" | "spent";
	startX: number;
	startY: number;
	x: number;
	y: number;
	/** From the card's corner to the pointer, in card px. */
	grab: { x: number; y: number };
	scrollers: ReturnType<typeof outerScrollers>;
	holdTimer?: ReturnType<typeof setTimeout>;
}

interface Offset {
	value: MotionValue<number>;
	animation?: AnimationPlaybackControls;
}

/** How far a card is drawn from its place in the layout. */
interface Drift {
	x: Offset;
	y: Offset;
}

const createOffset = (): Offset => ({ value: motionValue(0) });
const createDrift = (): Drift => ({ x: createOffset(), y: createOffset() });

/** The card in the air. */
const createAir = () => ({
	x: motionValue(0),
	y: motionValue(0),
	width: motionValue(0),
	rotate: motionValue(0),
	lift: motionValue(0),
});

const clamp = (value: number, min: number, max: number) =>
	Math.min(Math.max(value, min), max);

function getOrCreate<V>(map: Map<string, V>, key: string, create: () => V) {
	let value = map.get(key);
	if (!value) {
		value = create();
		map.set(key, value);
	}
	return value;
}

function register<V>(map: Map<string, V>, key: string, value: V | null) {
	if (value) map.set(key, value);
	else map.delete(key);
}

/** Eats the click that follows a drag, so dropping a card never opens its link. */
const swallowClick = (event: MouseEvent) => {
	event.preventDefault();
	event.stopPropagation();
};

/** Scrolls `area` when the pointer is near its edges. Returns whether it moved. */
function edgeScroll(
	area: Element,
	box: { left: number; top: number; right: number; bottom: number },
	press: Press,
	dt: number,
	/** Farthest it may scroll. */
	limit = { left: Number.POSITIVE_INFINITY, top: Number.POSITIVE_INFINITY },
) {
	const speed = (at: number, start: number, min: number, max: number) => {
		const edge = Math.min(SCROLL_EDGE, (max - min) / 4);
		// Only towards an edge the pointer has moved to, so picking up a card
		// that already sits at the edge doesn't scroll by itself.
		const near =
			at < min + edge && at < start - 8
				? -(min + edge - at)
				: at > max - edge && at > start + 8
					? at - (max - edge)
					: 0;
		const amount = Math.min(Math.abs(near) / edge, 1) ** 2;
		return Math.sign(near) * Math.ceil(amount * SCROLL_MAX_SPEED * (dt / 16.7));
	};
	const { scrollLeft, scrollTop } = area;
	const left = Math.min(
		speed(press.x, press.startX, box.left, box.right),
		Math.max(limit.left - scrollLeft, 0),
	);
	const top = Math.min(
		speed(press.y, press.startY, box.top, box.bottom),
		Math.max(limit.top - scrollTop, 0),
	);
	if (!left && !top) return false;
	area.scrollBy({ left, top, behavior: "instant" });
	return area.scrollLeft !== scrollLeft || area.scrollTop !== scrollTop;
}

/**
 * What the board can be scrolled by from outside, innermost first, and how far
 * each scrolls now. The held card can hang past the end of the page, and that
 * must not count as more page to scroll to.
 */
function outerScrollers(element: HTMLElement) {
	const found: Element[] = [];
	for (
		let node = element.parentElement;
		node && node !== document.body;
		node = node.parentElement
	) {
		const { overflowX, overflowY } = getComputedStyle(node);
		if (/auto|scroll/.test(overflowX + overflowY)) found.push(node);
	}
	if (document.scrollingElement) found.push(document.scrollingElement);
	return found.map((area) => ({
		area,
		limit: {
			left: area.scrollWidth - area.clientWidth,
			top: area.scrollHeight - area.clientHeight,
		},
	}));
}

export function KanbanLift<T>({
	columns: columnsProp,
	defaultColumns,
	onColumnsChange,
	getCardId,
	renderCard,
	getCardLabel,
	canDrop,
	isCardDisabled,
	disabled = false,
	renderHeader,
	renderFooter,
	emptyMessage = "No cards",
	label = "Board",
	haptics = true,
	columnClassName,
	listClassName,
	cardClassName,
	className,
	onDragStart,
	onContextMenu,
	...props
}: KanbanLiftProps<T>) {
	const [internalColumns, setInternalColumns] = useState<KanbanColumn<T>[]>(
		() => defaultColumns ?? [],
	);
	const columns = columnsProp ?? internalColumns;
	const [lift, setLift] = useState<Lift | null>(null);
	const [announcement, setAnnouncement] = useState("");
	const [focusedId, setFocusedId] = useState<string | null>(null);
	const instructionsId = useId();

	const systemReduced = useReducedMotion();
	const configReduced = useReducedMotionConfig();
	const reducedMotion = Boolean(systemReduced || configReduced);
	const { trigger: haptic } = useWebHaptics();

	// Motion lives outside React, so it carries on through re-renders.
	const [air] = useState(createAir);
	const [cardDrift] = useState(() => new Map<string, Drift>());
	const [footerDrift] = useState(() => new Map<string, Offset>());
	const [panelSlack] = useState(() => new Map<string, Offset>());
	const [boardFloor] = useState(createOffset);
	// Spelled out in px: Motion adds no unit to `minHeight` by itself.
	const boardMinHeight = useMotionTemplate`${boardFloor.value}px`;

	const layerRef = useRef<HTMLDivElement>(null);
	const boardRef = useRef<HTMLDivElement>(null);
	const columnEls = useRef(new Map<string, HTMLDivElement>());
	const listEls = useRef(new Map<string, HTMLUListElement>());
	const footerEls = useRef(new Map<string, HTMLDivElement>());
	const cardEls = useRef(new Map<string, HTMLLIElement>());
	const buttonEls = useRef(new Map<string, HTMLButtonElement>());
	const slotRef = useRef<HTMLLIElement>(null);

	const pressRef = useRef<Press | null>(null);
	/** Where the card in the air is heading, unless the pointer holds it. */
	const aimRef = useRef<{ x: number; y: number } | null>(null);
	const focusRef = useRef<string | null>(null);
	const frameRef = useRef(0);
	const swingRef = useRef({ time: 0, x: 0, speed: 0, spin: 0 });
	/** Layout as of the last commit, for gliding from old places to new ones. */
	const layoutRef = useRef({
		cards: new Map<string, { columnId: string; top: number }>(),
		columns: new Map<string, { height: number; footer: number }>(),
		board: 0,
	});

	const heldId = lift?.phase === "held" ? lift.id : null;

	const locate = (id: string) => {
		for (const column of columns) {
			const index = column.cards.findIndex((card) => getCardId(card) === id);
			if (index !== -1) return { column, index, card: column.cards[index] };
		}
		return null;
	};
	const labelOf = (id: string) => {
		const found = locate(id);
		return found && getCardLabel ? getCardLabel(found.card) : id;
	};
	const isLocked = (card: T) => disabled || Boolean(isCardDisabled?.(card));
	const isFull = (column: KanbanColumn<T>) =>
		column.limit !== undefined && column.cards.length >= column.limit;
	const accepts = (column: KanbanColumn<T>, id: string) => {
		const home = locate(id);
		if (!home) return false;
		if (home.column.id === column.id) return true;
		return !isFull(column) && (canDrop?.(home.card, column) ?? true);
	};
	/**
	 * The columns can change while a card is held. Returns `to` as it is now, or
	 * nothing if its column is gone or won't take the card any more.
	 */
	const stillOpen = (to: KanbanPlace, id: string): KanbanPlace | null => {
		const column = columns.find((candidate) => candidate.id === to.columnId);
		if (!column || !accepts(column, id)) return null;
		const others = column.cards.filter((card) => getCardId(card) !== id).length;
		return { columnId: column.id, index: clamp(to.index, 0, others) };
	};

	const announce = (message: string) => {
		// Cleared first, so repeating the same text is still read out.
		setAnnouncement("");
		requestAnimationFrame(() => setAnnouncement(message));
	};
	const tap = () => {
		if (haptics) void haptic("selection");
	};

	/* --------------------------------- motion --------------------------------- */

	/** Moves an offset by `delta` at once and lets it glide back to 0. */
	const shift = (offset: Offset, delta: number) => {
		offset.animation?.stop();
		if (reducedMotion) {
			offset.value.jump(0);
			return;
		}
		const velocity = offset.value.getVelocity();
		offset.value.set(offset.value.get() + delta);
		offset.animation = animate(offset.value, 0, { ...glide, velocity });
	};

	const toLayer = (clientX: number, clientY: number) => {
		const layer = layerRef.current;
		if (!layer) return { x: 0, y: 0, scale: 1 };
		const box = layer.getBoundingClientRect();
		// The board may sit inside a CSS zoom or scale.
		const scale = box.width / layer.offsetWidth || 1;
		return {
			x: (clientX - box.left) / scale,
			y: (clientY - box.top) / scale,
			scale,
		};
	};

	/** Sends the card in the air to its slot, or to the card it lands as. */
	const aim = () => {
		if (!lift || (lift.phase === "held" && lift.input === "pointer")) return;
		const element =
			lift.phase === "held" ? slotRef.current : cardEls.current.get(lift.id);
		if (!element) return;
		const box = element.getBoundingClientRect();
		const { x, y } = toLayer(box.left, box.top);
		const last = aimRef.current;
		if (last && Math.abs(last.x - x) < 0.5 && Math.abs(last.y - y) < 0.5)
			return;
		aimRef.current = { x, y };
		if (reducedMotion) {
			air.x.jump(x);
			air.y.jump(y);
			air.width.jump(element.offsetWidth);
			return;
		}
		animate(air.x, x, glide);
		animate(air.y, y, glide);
		animate(air.width, element.offsetWidth, glide);
	};

	/** Reads the layout. With `move`, whatever changed place glides from its old one. */
	const reflow = (move: boolean) => {
		const before = layoutRef.current;
		const next: typeof before = {
			cards: new Map(),
			columns: new Map(),
			board: 0,
		};
		// The natural height, without the floor that holds the board open.
		for (const { offsetTop, offsetHeight } of columnEls.current.values())
			next.board = Math.max(next.board, offsetTop + offsetHeight);
		for (const column of columns) {
			next.columns.set(column.id, {
				height: columnEls.current.get(column.id)?.offsetHeight ?? 0,
				footer: footerEls.current.get(column.id)?.offsetTop ?? 0,
			});
			for (const card of column.cards) {
				const id = getCardId(card);
				const element = cardEls.current.get(id);
				if (!element || id === heldId) continue;
				next.cards.set(id, { columnId: column.id, top: element.offsetTop });
			}
		}
		layoutRef.current = next;
		if (!move) return;

		for (const [id, { columnId, top }] of next.cards) {
			const old = before.cards.get(id);
			if (!old || id === lift?.id) continue;
			if (old.columnId !== columnId || old.top === top) continue;
			shift(getOrCreate(cardDrift, id, createDrift).y, old.top - top);
		}
		for (const [id, { height, footer }] of next.columns) {
			const old = before.columns.get(id);
			if (!old) continue;
			if (old.height !== height)
				shift(getOrCreate(panelSlack, id, createOffset), height - old.height);
			if (old.footer !== footer)
				shift(getOrCreate(footerDrift, id, createOffset), old.footer - footer);
		}

		// While a card is held the board never gets shorter, so the page below
		// doesn't jump up and down as the slot moves between columns.
		if (heldId !== null) {
			boardFloor.animation?.stop();
			boardFloor.value.jump(
				Math.max(boardFloor.value.get(), before.board, next.board),
			);
		} else if (boardFloor.value.get() > 0) {
			const floor = boardFloor.value;
			boardFloor.animation?.stop();
			if (reducedMotion || floor.get() <= next.board) floor.jump(0);
			else
				boardFloor.animation = animate(floor, next.board, {
					...glide,
					onComplete: () => floor.jump(0),
				});
		}
	};

	const swing = (dt: number) => {
		const state = swingRef.current;
		const x = air.x.get();
		const speed = ((x - state.x) / dt) * 1000;
		state.x = x;
		state.speed +=
			(speed - state.speed) * (1 - Math.exp(-dt / VELOCITY_SMOOTHING_MS));
		if (!lift || reducedMotion) return;
		const landing = lift.phase === "settling";
		const { stiffness, damping } = landing ? SWING_LANDING : SWING_LOOSE;
		// Like a sheet of card between two fingers: it hangs down on the side
		// away from the grip, and its lower edge trails behind the hand.
		const side = clamp((lift.grip.x / (air.width.get() || 1)) * 2 - 1, -1, 1);
		const target = landing
			? 0
			: clamp(
					-side * DROOP + state.speed * SWING_PER_VELOCITY,
					-MAX_SWING,
					MAX_SWING,
				);
		let angle = air.rotate.get();
		// Small fixed steps keep the spring stable when a frame is late.
		for (let left = dt / 1000; left > 0; left -= 1 / 240) {
			const step = Math.min(left, 1 / 240);
			state.spin +=
				((target - angle) * stiffness - state.spin * damping) * step;
			angle += state.spin * step;
		}
		air.rotate.set(angle);
	};

	const tick = (now: number) => {
		const state = swingRef.current;
		const dt = clamp(now - state.time, 1, 50);
		state.time = now;
		const press = pressRef.current;
		if (press?.phase === "dragging" && heldId !== null) {
			autoScroll(press, dt);
			follow(press);
		}
		swing(dt);
		if (
			lift?.phase === "settling" &&
			!air.x.isAnimating() &&
			!air.y.isAnimating() &&
			!air.lift.isAnimating()
		) {
			air.rotate.jump(0);
			setLift(null);
			return;
		}
		frameRef.current = requestAnimationFrame((time) =>
			latest.current.tick(time),
		);
	};

	const startLoop = () => {
		cancelAnimationFrame(frameRef.current);
		swingRef.current = {
			time: performance.now(),
			x: air.x.get(),
			speed: 0,
			spin: 0,
		};
		frameRef.current = requestAnimationFrame((time) =>
			latest.current.tick(time),
		);
	};

	/* ------------------------------ lift and drop ------------------------------ */

	/** Takes a card off the board. `at` is the pointer, or nothing for the keyboard. */
	const pickUp = (id: string, at?: { x: number; y: number }) => {
		const element = cardEls.current.get(id);
		const found = locate(id);
		if (!element || !found) return null;

		if (lift?.phase === "settling" && lift.id !== id) {
			// Another card is still landing. It finishes as a card on the board.
			const landing = cardEls.current.get(lift.id);
			if (landing) {
				const box = landing.getBoundingClientRect();
				const place = toLayer(box.left, box.top);
				const drift = getOrCreate(cardDrift, lift.id, createDrift);
				shift(drift.x, air.x.get() - place.x);
				shift(drift.y, air.y.get() - place.y);
			}
		}
		for (const value of Object.values(air)) value.stop();
		if (lift?.id !== id) {
			const box = element.getBoundingClientRect();
			const place = toLayer(box.left, box.top);
			air.x.jump(place.x);
			air.y.jump(place.y);
			air.width.jump(element.offsetWidth);
			air.rotate.jump(0);
			air.lift.jump(0);
		}
		const drift = getOrCreate(cardDrift, id, createDrift);
		for (const offset of [drift.x, drift.y]) {
			offset.animation?.stop();
			offset.value.jump(0);
		}

		const width = element.offsetWidth;
		const height = element.offsetHeight;
		let grab = { x: width / 2, y: 0 };
		if (at) {
			const pointer = toLayer(at.x, at.y);
			grab = { x: pointer.x - air.x.get(), y: pointer.y - air.y.get() };
		}
		aimRef.current = null;
		if (reducedMotion) air.lift.jump(1);
		else animate(air.lift, 1, liftIn);
		setLift({
			id,
			phase: "held",
			input: at ? "pointer" : "keyboard",
			to: { columnId: found.column.id, index: found.index },
			refusedBy: null,
			height,
			grip: { x: clamp(grab.x, 0, width), y: clamp(grab.y, 0, height) },
		});
		startLoop();
		tap();
		return grab;
	};

	const place = (to: KanbanPlace, refusedBy: string | null = null) => {
		if (!lift) return;
		const moved =
			lift.to.columnId !== to.columnId || lift.to.index !== to.index;
		if (!moved && lift.refusedBy === refusedBy) return;
		if (moved) tap();
		setLift({ ...lift, to, refusedBy });
	};

	const letGo = (at: KanbanPlace | null) => {
		if (lift?.phase !== "held") return;
		const found = locate(lift.id);
		if (!found) return;
		const to = at && stillOpen(at, lift.id);
		const from = { columnId: found.column.id, index: found.index };
		const name = labelOf(lift.id);
		const moved =
			to && (to.columnId !== from.columnId || to.index !== from.index);

		aimRef.current = null;
		if (reducedMotion) air.lift.jump(0);
		else animate(air.lift, 0, glide);
		setLift({ ...lift, phase: "settling", to: to ?? from, refusedBy: null });

		if (!moved) {
			announce(`${name} is back in ${found.column.title}.`);
			return;
		}
		const next = columns.map((column) => {
			if (column.id !== from.columnId && column.id !== to.columnId)
				return column;
			const cards = column.cards.filter((card) => getCardId(card) !== lift.id);
			if (column.id === to.columnId) cards.splice(to.index, 0, found.card);
			return { ...column, cards };
		});
		if (columnsProp === undefined) setInternalColumns(next);
		onColumnsChange?.(next, { card: found.card, from, to });
		const target = next.find((column) => column.id === to.columnId);
		announce(
			`Dropped ${name} in ${target?.title}, position ${to.index + 1} of ${target?.cards.length}.`,
		);
	};

	/* ------------------------------ pointer drag ------------------------------ */

	const autoScroll = (press: Press, dt: number) => {
		const board = boardRef.current;
		if (!board || !lift) return;
		const list = listEls.current.get(lift.to.columnId);
		if (
			list &&
			lift.refusedBy === null &&
			edgeScroll(list, list.getBoundingClientRect(), press, dt)
		)
			return;
		const sideways = { left: Number.POSITIVE_INFINITY, top: 0 };
		const boardBox = board.getBoundingClientRect();
		if (edgeScroll(board, boardBox, press, dt, sideways)) return;
		const { clientWidth: right, clientHeight: bottom } =
			document.documentElement;
		for (const { area, limit } of press.scrollers) {
			const box =
				area === document.scrollingElement
					? { left: 0, top: 0, right, bottom }
					: area.getBoundingClientRect();
			if (edgeScroll(area, box, press, dt, limit)) return;
		}
	};

	/** Keeps the held card under the pointer, and its slot where it would land. */
	const follow = (press: Press) => {
		const pointer = toLayer(press.x, press.y);
		air.x.set(pointer.x - press.grab.x);
		air.y.set(pointer.y - press.grab.y);
		const to = findSlot(press.id);
		if (to) place(to.place, to.refusedBy);
		return to?.place ?? null;
	};

	const findSlot = (id: string) => {
		const home = locate(id);
		if (!home || !lift) return null;
		const centerX = air.x.get() + air.width.get() / 2;
		const centerY = air.y.get() + lift.height / 2;

		// The column the card is over, or the nearest one. Sideways distance
		// counts most, so below a short column still means that column.
		let column = home.column;
		let nearest = Number.POSITIVE_INFINITY;
		for (const candidate of columns) {
			const element = columnEls.current.get(candidate.id);
			if (!element) continue;
			const box = element.getBoundingClientRect();
			const start = toLayer(box.left, box.top);
			const end = toLayer(box.right, box.bottom);
			const dx = Math.max(start.x - centerX, centerX - end.x, 0);
			const dy = Math.max(start.y - centerY, centerY - end.y, 0);
			const distance = dx + dy * 0.1;
			if (distance < nearest) {
				nearest = distance;
				column = candidate;
			}
		}
		if (!accepts(column, id)) {
			// Let go here and it goes home, so that is where the slot is.
			return {
				place: { columnId: home.column.id, index: home.index },
				refusedBy: column.id,
			};
		}

		const list = listEls.current.get(column.id);
		if (!list) return null;
		const box = list.getBoundingClientRect();
		const cardTop = air.y.get() - toLayer(box.left, box.top).y + list.scrollTop;
		const style = getComputedStyle(list);
		const gap = Number.parseFloat(style.rowGap) || 0;
		const current = lift.to.columnId === column.id ? lift.to.index : -1;

		// Where the slot would start at each index, laid out without the held
		// card. The closest one wins, whatever the card heights.
		let top = Number.parseFloat(style.paddingTop) || 0;
		let index = 0;
		let best = Number.POSITIVE_INFINITY;
		const consider = (at: number) => {
			const distance =
				Math.abs(top - cardTop) - (at === current ? SLOT_HYSTERESIS : 0);
			if (distance >= best) return;
			best = distance;
			index = at;
		};
		const others = column.cards.map(getCardId).filter((other) => other !== id);
		others.forEach((other, at) => {
			consider(at);
			top += (cardEls.current.get(other)?.offsetHeight ?? 0) + gap;
		});
		consider(others.length);
		return { place: { columnId: column.id, index }, refusedBy: null };
	};

	const startDrag = (press: Press) => {
		const grab = pickUp(press.id, { x: press.startX, y: press.startY });
		if (!grab) {
			endPress();
			return;
		}
		press.phase = "dragging";
		if (boardRef.current) press.scrollers = outerScrollers(boardRef.current);
		press.grab = grab;
		// Captured only now: capturing on press would steal clicks from links.
		try {
			cardEls.current.get(press.id)?.setPointerCapture(press.pointerId);
		} catch {
			// Synthetic pointers can't be captured. The window still hears them.
		}
		window.addEventListener("click", swallowClick, true);
	};

	const endPress = () => {
		const press = pressRef.current;
		if (!press) return;
		clearTimeout(press.holdTimer);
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
		// A touch that moves before the hold is up is a scroll.
		if (press.touch) endPress();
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
		event: ReactPointerEvent<HTMLLIElement>,
		id: string,
	) => {
		if (event.button !== 0 || !event.isPrimary) return;
		if (pressRef.current || heldId !== null) return;
		if ((event.target as Element).closest(NO_DRAG)) return;
		const press: Press = {
			id,
			pointerId: event.pointerId,
			touch: event.pointerType === "touch",
			phase: "pending",
			startX: event.clientX,
			startY: event.clientY,
			x: event.clientX,
			y: event.clientY,
			grab: { x: 0, y: 0 },
			scrollers: [],
		};
		pressRef.current = press;
		if (press.touch) {
			press.holdTimer = setTimeout(() => {
				if (pressRef.current === press) latest.current.startDrag(press);
			}, TOUCH_HOLD_MS);
		}
		listeners.attach();
	};

	/* -------------------------------- keyboard -------------------------------- */

	const describe = ({ columnId, index }: KanbanPlace) => {
		const column = columns.find(({ id }) => id === columnId);
		if (!column || !lift) return "";
		const others = column.cards.filter((card) => getCardId(card) !== lift.id);
		return `${column.title}, position ${index + 1} of ${others.length + 1}`;
	};

	const stepHeld = (sideways: number, vertical: number) => {
		if (!lift) return;
		const countIn = (column: KanbanColumn<T>) =>
			column.cards.filter((card) => getCardId(card) !== lift.id).length;
		let at = columns.findIndex(({ id }) => id === lift.to.columnId);
		if (at === -1) return;
		if (sideways === 0) {
			const index = clamp(lift.to.index + vertical, 0, countIn(columns[at]));
			if (index === lift.to.index) return;
			const to = { columnId: lift.to.columnId, index };
			place(to);
			announce(`${describe(to)}.`);
			return;
		}
		// Columns that won't take the card are passed over.
		const refused: string[] = [];
		for (at += sideways; columns[at]; at += sideways) {
			const column = columns[at];
			if (!accepts(column, lift.id)) {
				refused.push(
					isFull(column)
						? `${column.title} is full`
						: `${column.title} doesn't take this card`,
				);
				continue;
			}
			const to = {
				columnId: column.id,
				index: Math.min(lift.to.index, countIn(column)),
			};
			place(to);
			announce([...refused, describe(to), ""].join(". ").trim());
			return;
		}
		if (refused.length) announce(`${refused.join(". ")}.`);
	};

	/** With nothing held, arrow keys walk between cards. */
	const focusNext = (id: string, sideways: number, vertical: number) => {
		const found = locate(id);
		if (!found) return;
		const focusable = (card: T) => !isLocked(card);
		if (sideways === 0) {
			const { cards } = found.column;
			for (let at = found.index + vertical; cards[at]; at += vertical) {
				if (!focusable(cards[at])) continue;
				buttonEls.current.get(getCardId(cards[at]))?.focus();
				return;
			}
			return;
		}
		let at = columns.indexOf(found.column);
		for (at += sideways; columns[at]; at += sideways) {
			const cards = columns[at].cards.filter(focusable);
			if (!cards.length) continue;
			const card = cards[Math.min(found.index, cards.length - 1)];
			buttonEls.current.get(getCardId(card))?.focus();
			return;
		}
	};

	const onCardClick = (event: ReactMouseEvent, id: string) => {
		// Enter, Space, and screen readers click with no pointer.
		if (event.detail !== 0 || pressRef.current) return;
		if (heldId !== null) {
			focusRef.current = id;
			letGo(lift?.to ?? null);
			return;
		}
		const found = locate(id);
		if (!found || isLocked(found.card) || !pickUp(id)) return;
		announce(
			`Picked up ${labelOf(id)} from ${found.column.title}, position ${found.index + 1} of ${found.column.cards.length}. Move it with the arrow keys, Space to drop, Escape to cancel.`,
		);
	};

	const onCardKeyDown = (
		event: KeyboardEvent<HTMLButtonElement>,
		id: string,
	) => {
		if (event.altKey || event.ctrlKey || event.metaKey) return;
		const board = boardRef.current;
		const rtl = board && getComputedStyle(board).direction === "rtl" ? -1 : 1;
		const step = heldId === null ? focusNext.bind(null, id) : stepHeld;
		switch (event.key) {
			case "ArrowUp":
				step(0, -1);
				break;
			case "ArrowDown":
				step(0, 1);
				break;
			case "ArrowLeft":
				step(-rtl, 0);
				break;
			case "ArrowRight":
				step(rtl, 0);
				break;
			case "Home":
			case "End":
				if (heldId === null) return;
				stepHeld(
					0,
					event.key === "Home"
						? Number.NEGATIVE_INFINITY
						: Number.POSITIVE_INFINITY,
				);
				break;
			case "Escape":
				if (heldId === null) return;
				event.stopPropagation();
				focusRef.current = id;
				letGo(null);
				break;
			case "Enter":
			case " ":
				// Holding the key down must not pick up and drop over and over.
				if (!event.repeat) return;
				break;
			default:
				return;
		}
		event.preventDefault();
	};

	const onCardBlur = (event: FocusEvent<HTMLButtonElement>) => {
		setFocusedId(null);
		if (lift?.phase !== "held" || lift.input !== "keyboard") return;
		// Switching windows blurs too, but focus is still on the card then.
		if (document.activeElement !== event.currentTarget) letGo(lift.to);
	};

	/* -------------------------------- lifecycle -------------------------------- */

	// The frame loop and window listeners outlive a render, so they go through
	// this to reach the current one.
	const handlers = {
		tick,
		startDrag,
		onPointerMove,
		onPointerEnd,
		onEscape,
		reflow,
		aim,
	};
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
		if (lift && !cardEls.current.has(lift.id)) {
			// The card was removed from outside while it was in the air.
			if (pressRef.current) pressRef.current.phase = "spent";
			cancelAnimationFrame(frameRef.current);
			setLift(null);
		}
		reflow(true);
		if (lift?.phase === "held" && lift.input === "keyboard") {
			// A pointer finds its slot again every frame. Here the slot stays where
			// the last key press put it, so check that the card can still go there.
			const home = locate(lift.id);
			const to = stillOpen(lift.to, lift.id);
			if (to) place(to);
			else if (home) {
				const back = { columnId: home.column.id, index: home.index };
				place(back);
				announce(
					`${labelOf(lift.id)} can't go there any more. Back in ${describe(back)}.`,
				);
			}
			// If the parent moved the held card to another column, its button is a
			// new one and the keys no longer reach it.
			if (document.activeElement === document.body) focusRef.current = lift.id;
			slotRef.current?.scrollIntoView({
				block: "nearest",
				inline: "nearest",
				behavior: "instant",
			});
		}
		aim();
		if (focusRef.current !== null) {
			const button = buttonEls.current.get(focusRef.current);
			focusRef.current = null;
			if (document.activeElement !== button)
				button?.focus({ preventScroll: true });
		}
	});

	const columnIds = columns.map(({ id }) => id).join("\n");
	useEffect(() => {
		if (!boardRef.current) return;
		// Resizes aren't moves: note the new layout, but don't animate to it.
		const observer = new ResizeObserver(() => {
			latest.current.reflow(false);
			latest.current.aim();
		});
		observer.observe(boardRef.current);
		for (const id of columnIds.split("\n")) {
			const element = columnEls.current.get(id);
			if (element) observer.observe(element);
		}
		return () => observer.disconnect();
	}, [columnIds]);

	useEffect(() => {
		const root = layerRef.current?.parentElement;
		// Once a touch has lifted a card, the page must not scroll under it.
		const holdPage = (event: TouchEvent) => {
			if (pressRef.current?.phase === "dragging") event.preventDefault();
		};
		root?.addEventListener("touchmove", holdPage, { passive: false });
		return () => root?.removeEventListener("touchmove", holdPage);
	}, []);

	useEffect(() => {
		return () => {
			listeners.detach();
			clearTimeout(pressRef.current?.holdTimer);
			pressRef.current = null;
			cancelAnimationFrame(frameRef.current);
			window.removeEventListener("click", swallowClick, true);
		};
	}, [listeners]);

	const flying = lift && locate(lift.id);

	return (
		<div
			data-slot="kanban-lift"
			data-lifted={heldId !== null || undefined}
			className={cn(
				"relative isolate w-full [--kanban-lift-column:color-mix(in_oklab,var(--muted)_70%,transparent)] data-lifted:z-10",
				className,
			)}
			onDragStart={(event) => {
				// A native drag of a link or image would cancel the pointer.
				if (pressRef.current) event.preventDefault();
				onDragStart?.(event);
			}}
			onContextMenu={(event) => {
				// Long-pressing a link opens a menu on Android, mid-lift.
				if (pressRef.current?.touch) event.preventDefault();
				onContextMenu?.(event);
			}}
			{...props}
		>
			<motion.div
				ref={boardRef}
				role="group"
				aria-label={label}
				data-slot="kanban-lift-board"
				style={{ minHeight: boardMinHeight }}
				className="relative flex h-full items-start gap-3 overflow-x-auto overflow-y-hidden overscroll-x-contain"
			>
				{columns.map((column) => {
					const slotHere = heldId !== null && lift?.to.columnId === column.id;
					const others = column.cards.filter(
						(card) => getCardId(card) !== heldId,
					).length;
					const count = others + (slotHere ? 1 : 0);
					const state =
						heldId === null
							? "idle"
							: lift?.refusedBy === column.id
								? "refused"
								: slotHere && lift?.refusedBy === null
									? "over"
									: "idle";
					const slot = slotHere && (
						<li
							// Keyed by position: a new slot mounts instead of the cards
							// around it moving in the DOM, which would drop focus.
							key={`slot:${lift?.to.index}`}
							ref={slotRef}
							aria-hidden
							data-slot="kanban-lift-slot"
							style={{ height: lift?.height }}
							className="shrink-0 scroll-m-4 rounded-xl bg-foreground/[0.06] starting:opacity-0 shadow-[inset_0_1px_2px_rgb(0_0_0/0.08)] transition-opacity duration-200 motion-reduce:transition-none dark:shadow-[inset_0_1px_2px_rgb(0_0_0/0.4)]"
						/>
					);
					let position = 0;
					return (
						<div
							key={column.id}
							ref={(element) => register(columnEls.current, column.id, element)}
							role="group"
							aria-label={column.title}
							data-slot="kanban-lift-column"
							data-state={state}
							className={cn(
								"group/column relative isolate flex max-h-full min-w-56 flex-1 basis-0 flex-col",
								columnClassName,
							)}
						>
							<motion.span
								aria-hidden
								data-slot="kanban-lift-panel"
								style={{
									bottom: getOrCreate(panelSlack, column.id, createOffset)
										.value,
								}}
								className="pointer-events-none absolute inset-x-0 top-0 -z-10 rounded-2xl bg-(--kanban-lift-column) ring-1 ring-transparent ring-inset transition-shadow duration-150 group-data-[state=over]/column:ring-foreground/15 group-data-[state=refused]/column:ring-destructive/60"
							/>
							{renderHeader ? (
								renderHeader(column, { count, state })
							) : (
								<div
									data-slot="kanban-lift-header"
									className="flex items-baseline justify-between gap-2 px-4 pt-3 pb-1 text-sm leading-5"
								>
									<span className="min-w-0 truncate font-medium">
										{column.title}
									</span>
									<span className="shrink-0 text-muted-foreground text-xs tabular-nums group-data-[state=refused]/column:text-destructive">
										{state === "refused" && isFull(column)
											? "Full"
											: column.limit === undefined
												? count
												: `${count} of ${column.limit}`}
									</span>
								</div>
							)}
							<div className="relative flex min-h-0 flex-col">
								<ul
									ref={(element) =>
										register(listEls.current, column.id, element)
									}
									aria-label={`${column.title} cards`}
									data-slot="kanban-lift-list"
									className={cn(
										"relative flex min-h-14 list-none flex-col gap-2 p-2",
										listClassName,
									)}
								>
									{column.cards.flatMap((card) => {
										const id = getCardId(card);
										const held = id === heldId;
										const slotFirst =
											slotHere && !held && position === lift?.to.index;
										if (!held) position++;
										const locked = isLocked(card);
										const drift = getOrCreate(cardDrift, id, createDrift);
										return [
											slotFirst && slot,
											<motion.li
												key={`card:${id}`}
												ref={(element) =>
													register(cardEls.current, id, element)
												}
												data-slot="kanban-lift-card"
												data-held={held || undefined}
												data-disabled={locked || undefined}
												style={{ x: drift.x.value, y: drift.y.value }}
												onPointerDown={
													locked
														? undefined
														: (event) => onPointerDown(event, id)
												}
												className={cn(
													CARD_SURFACE,
													"relative shrink-0 select-none [-webkit-touch-callout:none]",
													!locked && "cursor-grab",
													cardClassName,
													// The held card stays mounted, out of the flow, to keep
													// its focus and pointer. The copy in the air is drawn
													// in the layer below.
													held && "absolute inset-x-2 top-2 cursor-grabbing",
													id === lift?.id && "opacity-0",
												)}
											>
												<button
													ref={(element) =>
														register(buttonEls.current, id, element)
													}
													type="button"
													data-slot="kanban-lift-grip"
													aria-label={`Move ${getCardLabel ? getCardLabel(card) : id}`}
													aria-describedby={instructionsId}
													aria-pressed={held}
													// Disabling a focused button drops focus to the page, so
													// a card locked while in use stays focusable until left.
													disabled={locked && focusedId !== id}
													aria-disabled={locked || undefined}
													onFocus={() => setFocusedId(id)}
													onClick={(event) => onCardClick(event, id)}
													onKeyDown={(event) => onCardKeyDown(event, id)}
													onBlur={onCardBlur}
													className="absolute inset-0 cursor-[inherit] rounded-[inherit] outline-none focus-visible:outline-2 focus-visible:outline-ring focus-visible:outline-solid focus-visible:outline-offset-1"
												/>
												<div className="relative">
													{renderCard(card, {
														lifted: false,
														disabled: locked,
														columnId: column.id,
													})}
												</div>
											</motion.li>,
										];
									})}
									{slotHere && (lift?.to.index ?? 0) >= position && slot}
								</ul>
								{count === 0 && (
									<div
										data-slot="kanban-lift-empty"
										className="pointer-events-none absolute inset-0 grid place-items-center p-4 text-center text-muted-foreground text-xs"
									>
										{emptyMessage}
									</div>
								)}
							</div>
							{renderFooter && (
								<motion.div
									ref={(element) =>
										register(footerEls.current, column.id, element)
									}
									data-slot="kanban-lift-footer"
									style={{
										y: getOrCreate(footerDrift, column.id, createOffset).value,
									}}
									className="px-2 pb-2"
								>
									{renderFooter(column)}
								</motion.div>
							)}
						</div>
					);
				})}
			</motion.div>

			<div
				ref={layerRef}
				inert
				aria-hidden
				data-slot="kanban-lift-layer"
				className="pointer-events-none absolute inset-0 z-10"
			>
				{lift && flying && (
					<FlyingCard
						air={air}
						grip={lift.grip}
						reducedMotion={reducedMotion}
						focused={lift.phase === "held" && lift.input === "keyboard"}
						className={cardClassName}
					>
						{renderCard(flying.card, {
							lifted: true,
							disabled: false,
							columnId: flying.column.id,
						})}
					</FlyingCard>
				)}
			</div>

			<span id={instructionsId} hidden>
				Press Space to pick up the card. Move it with the arrow keys, press
				Space to drop it or Escape to cancel.
			</span>
			<span role="status" aria-live="polite" className="sr-only">
				{announcement}
			</span>
		</div>
	);
}

function FlyingCard({
	air,
	grip,
	reducedMotion,
	focused,
	className,
	children,
}: {
	air: ReturnType<typeof createAir>;
	grip: { x: number; y: number };
	reducedMotion: boolean;
	focused: boolean;
	className?: string;
	children: ReactNode;
}) {
	const scale = useTransform(air.lift, (lift) =>
		reducedMotion ? 1 : 1 + lift * (LIFT_SCALE - 1),
	);
	const shadowY = useTransform(air.lift, (lift) => lift * SHADOW_DROP);
	// A firmer edge in the air, where the card sits on top of others.
	const borderColor = useTransform(
		air.lift,
		(lift) =>
			`color-mix(in oklab, var(--foreground) ${lift * 20}%, var(--border))`,
	);
	const transformOrigin = `${grip.x}px ${grip.y}px`;

	return (
		<motion.div
			data-slot="kanban-lift-flying"
			style={{ x: air.x, y: air.y, width: air.width }}
			className="absolute top-0 left-0"
		>
			{/* The shadow falls straight down however the card swings. */}
			<motion.span
				style={{
					opacity: air.lift,
					y: shadowY,
					rotate: air.rotate,
					transformOrigin,
				}}
				className="absolute inset-x-1.5 inset-y-1 rounded-xl bg-black/25 blur-md dark:bg-black/80"
			/>
			<motion.div
				data-lifted
				style={{ rotate: air.rotate, scale, borderColor, transformOrigin }}
				className={cn(
					CARD_SURFACE,
					"relative",
					className,
					focused && "outline-2 outline-ring outline-solid outline-offset-1",
				)}
			>
				<div className="relative">{children}</div>
			</motion.div>
		</motion.div>
	);
}
