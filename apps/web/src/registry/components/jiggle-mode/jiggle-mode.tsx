"use client";

import {
	AnimatePresence,
	animate,
	motion,
	type PanInfo,
	type Transition,
	useDragControls,
	useMotionValue,
	useReducedMotion,
	useReducedMotionConfig,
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
	useMemo,
	useRef,
	useState,
} from "react";
import { useWebHaptics } from "web-haptics/react";
import { cn } from "@/lib/utils";

/** Peak tilt of the wiggle, in degrees either side of upright. */
const WIGGLE_DEG = 1.6;
/** Ms for one sweep from one extreme to the other. */
const WIGGLE_SWEEP_MS = 220;
/** Largest random start offset, in ms, so neighbours never wiggle in sync. */
const WIGGLE_MAX_DELAY_MS = 60;
/** Ms an item takes to ease back upright when editing ends or it is picked up. */
const SETTLE_MS = 160;
/** Ms a deleted item takes to shrink and fade before the grid reflows. */
const DELETE_MS = 200;
/** Px of mouse travel before a press on an item becomes a drag. */
const MOUSE_SLOP = 3;
/** Px a touch may drift during a long-press before it counts as a scroll. */
const TOUCH_SLOP = 8;

const badgeSpring: Transition = { type: "spring", stiffness: 500, damping: 24 };
const liftSpring: Transition = { type: "spring", stiffness: 420, damping: 30 };
const layoutSpring: Transition = {
	type: "spring",
	stiffness: 520,
	damping: 42,
};
const settle: Transition = { duration: SETTLE_MS / 1000, ease: "easeOut" };

const LIFT_SHADOW = "drop-shadow(0px 14px 14px rgb(0 0 0 / 0.22))";
const REST_SHADOW = "drop-shadow(0px 0px 0px rgb(0 0 0 / 0))";

export interface JiggleModeItem {
	/** Stable, unique id. */
	id: string;
	/** Name used by the delete badge ("Delete Maps"), announcements and the undo bar. */
	label: string;
	/** Set to `false` to hide the delete badge. The item still wiggles and reorders. */
	deletable?: boolean;
}

export interface JiggleModeRenderState {
	/** Jiggle mode is on. */
	editing: boolean;
	/** The item is lifted, by pointer or by keyboard. */
	dragging: boolean;
	/** Current position in the grid, from 0. */
	index: number;
}

export interface JiggleModeProps<T extends JiggleModeItem = JiggleModeItem> {
	/** Controlled items, in display order. */
	items?: T[];
	/** Initial items when uncontrolled. */
	defaultItems?: T[];
	/** Called with the next items after a reorder, delete or undo. */
	onItemsChange?: (items: T[]) => void;
	/** Renders the inside of one tile. The component adds the wiggle, badge and drag. */
	renderItem: (item: T, state: JiggleModeRenderState) => ReactNode;
	/** Called after a deleted item has animated out. */
	onDelete?: (id: string, item: T) => void;
	/** Called when Undo puts a deleted item back. */
	onRestore?: (id: string, item: T) => void;
	/** Controlled jiggle state. */
	editing?: boolean;
	/** Initial jiggle state when uncontrolled. */
	defaultEditing?: boolean;
	onEditingChange?: (editing: boolean) => void;
	/** Ms a delete stays undoable. `0` turns undo off. */
	undoMs?: number;
	/** Ms an item must be held to enter jiggle mode. `0` turns long-press off. */
	longPressMs?: number;
	/** Light haptic on enter and on each delete, selection ticks while reordering. */
	haptics?: boolean;
	/** Accessible name for the list. */
	label?: string;
	className?: string;
	/** The parts: `JiggleMode.Toggle`, `JiggleMode.Grid`, `JiggleMode.Undo`, plus anything else. */
	children?: ReactNode;
}

type Deleted = {
	key: number;
	item: JiggleModeItem;
	index: number;
};

type ContextValue = {
	listId: string;
	hintId: string;
	label: string;
	items: JiggleModeItem[];
	editing: boolean;
	setEditing: (editing: boolean) => void;
	reduceMotion: boolean;
	renderItem: (item: JiggleModeItem, state: JiggleModeRenderState) => ReactNode;
	longPressMs: number;
	removing: ReadonlySet<string>;
	requestDelete: (id: string, focusAfter: boolean) => void;
	finishDelete: (id: string) => void;
	draggingId: string | null;
	raisedId: string | null;
	grabbedId: string | null;
	beginPointerDrag: (id: string) => void;
	movePointerDrag: (id: string, clientX: number, clientY: number) => void;
	endPointerDrag: (id: string) => void;
	onItemKeyDown: (event: KeyboardEvent<HTMLLIElement>, id: string) => void;
	gridRef: RefObject<HTMLUListElement | null>;
	columnsRef: RefObject<number>;
	itemRefs: RefObject<Map<string, HTMLLIElement>>;
	toggleRef: RefObject<HTMLButtonElement | null>;
	deleted: Deleted | null;
	undo: () => void;
	undoMs: number;
	undoPaused: boolean;
	setUndoPaused: (paused: boolean) => void;
	announce: (message: string) => void;
};

const JiggleModeContext = createContext<ContextValue | null>(null);

function useJiggleMode(part: string) {
	const context = useContext(JiggleModeContext);
	if (!context) {
		throw new Error(`<JiggleMode.${part}> must be used inside <JiggleMode>.`);
	}
	return context;
}

/** Small deterministic hash, so the wiggle phase is stable across SSR and hydration. */
function hashOf(value: string) {
	let hash = 2166136261;
	for (let index = 0; index < value.length; index++) {
		hash ^= value.charCodeAt(index);
		hash = Math.imul(hash, 16777619);
	}
	return hash >>> 0;
}

function sameOrder(a: JiggleModeItem[], b: JiggleModeItem[]) {
	return a.length === b.length && a.every((item, index) => item === b[index]);
}

function moveItem<T>(list: T[], from: number, to: number) {
	const next = list.slice();
	const [moved] = next.splice(from, 1);
	if (moved !== undefined) next.splice(to, 0, moved);
	return next;
}

/**
 * Root. Holds the items, the jiggle state and the undo window, and renders its
 * children (`JiggleMode.Toggle`, `JiggleMode.Grid`, `JiggleMode.Undo`) in a
 * plain wrapper, so you lay the parts out however you like.
 */
function JiggleModeRoot<T extends JiggleModeItem>({
	items: itemsProp,
	defaultItems,
	onItemsChange,
	renderItem,
	onDelete,
	onRestore,
	editing: editingProp,
	defaultEditing = false,
	onEditingChange,
	undoMs = 4000,
	longPressMs = 500,
	haptics = true,
	label = "Items",
	className,
	children,
}: JiggleModeProps<T>) {
	const listId = useId();
	const hintId = useId();
	const itemsControlled = itemsProp !== undefined;
	const [ownItems, setOwnItems] = useState<T[]>(() => defaultItems ?? []);
	const items = (itemsControlled ? itemsProp : ownItems) as T[];

	const editingControlled = editingProp !== undefined;
	const [ownEditing, setOwnEditing] = useState(defaultEditing);
	const editing = editingControlled ? editingProp : ownEditing;

	const prefersReducedMotion = useReducedMotion();
	const configReducedMotion = useReducedMotionConfig();
	const reduceMotion = Boolean(prefersReducedMotion || configReducedMotion);

	const { trigger: haptic } = useWebHaptics();

	/** Draft order while an item is lifted; committed on drop. */
	const [draft, setDraft] = useState<string[] | null>(null);
	const [draggingId, setDraggingId] = useState<string | null>(null);
	const [raisedId, setRaisedId] = useState<string | null>(null);
	const [grabbedId, setGrabbedId] = useState<string | null>(null);
	const [removing, setRemoving] = useState<ReadonlySet<string>>(
		() => new Set(),
	);
	const [deletedStack, setDeletedStack] = useState<Deleted[]>([]);
	const [undoPaused, setUndoPaused] = useState(false);
	const [announcement, setAnnouncement] = useState("");

	const gridRef = useRef<HTMLUListElement | null>(null);
	const columnsRef = useRef(3);
	const itemRefs = useRef(new Map<string, HTMLLIElement>());
	const toggleRef = useRef<HTMLButtonElement | null>(null);
	const grabStartRef = useRef<string[] | null>(null);
	const cancelDragRef = useRef(false);
	const focusAfterDeleteRef = useRef(new Set<string>());
	const focusIdRef = useRef<string | null>(null);
	const deleteKeyRef = useRef(0);

	const latest = useRef({ items, onItemsChange, onDelete, onRestore, haptics });
	useLayoutEffect(() => {
		latest.current = { items, onItemsChange, onDelete, onRestore, haptics };
	});

	const announce = useCallback((message: string) => {
		// Clear first so the same sentence twice is still read out.
		setAnnouncement("");
		requestAnimationFrame(() => setAnnouncement(message));
	}, []);

	const commitItems = useCallback(
		(next: JiggleModeItem[]) => {
			if (!itemsControlled) setOwnItems(next as T[]);
			latest.current.onItemsChange?.(next as T[]);
		},
		[itemsControlled],
	);

	const setEditing = useCallback(
		(next: boolean) => {
			if (next === editing) return;
			if (next && latest.current.haptics) void haptic("light");
			if (!editingControlled) setOwnEditing(next);
			onEditingChange?.(next);
			announce(
				next
					? "Editing. Drag items to reorder, or delete them."
					: "Done editing.",
			);
		},
		[editing, editingControlled, onEditingChange, announce, haptic],
	);

	// Leaving jiggle mode drops anything still held where it is.
	const [wasEditing, setWasEditing] = useState(editing);
	if (wasEditing !== editing) {
		setWasEditing(editing);
		if (!editing && grabbedId) {
			setGrabbedId(null);
			setDraft(null);
		}
	}

	const displayed = useMemo(() => {
		if (!draft) return items as JiggleModeItem[];
		const byId = new Map(items.map((item) => [item.id, item]));
		const ordered = draft
			.map((id) => byId.get(id))
			.filter((item): item is T => item !== undefined);
		const extra = items.filter((item) => !draft.includes(item.id));
		return [...ordered, ...extra] as JiggleModeItem[];
	}, [draft, items]);

	const draftRef = useRef(draft);
	useLayoutEffect(() => {
		draftRef.current = draft;
	});

	const commitDraft = useCallback(() => {
		const current = draftRef.current;
		draftRef.current = null;
		setDraft(null);
		if (!current) return;
		const items = latest.current.items;
		const byId = new Map(items.map((item) => [item.id, item]));
		const ordered = current
			.map((id) => byId.get(id))
			.filter((item): item is T => item !== undefined);
		const extra = items.filter((item) => !current.includes(item.id));
		const merged = [...ordered, ...extra];
		if (!sameOrder(merged, items)) commitItems(merged);
	}, [commitItems]);

	// Pointer drag ------------------------------------------------------------
	const beginPointerDrag = useCallback((id: string) => {
		cancelDragRef.current = false;
		setDraggingId(id);
		setRaisedId(id);
		setDraft(latest.current.items.map((item) => item.id));
	}, []);

	const movePointerDrag = useCallback(
		(id: string, clientX: number, clientY: number) => {
			const grid = gridRef.current;
			if (!grid) return;
			setDraft((current) => {
				if (!current) return current;
				const count = current.length;
				const columns = Math.max(1, columnsRef.current);
				const rows = Math.max(1, Math.ceil(count / columns));
				const rect = grid.getBoundingClientRect();
				// Capture pages zoom the stage; rect is zoomed, offsetWidth isn't.
				const scale = grid.offsetWidth ? rect.width / grid.offsetWidth : 1;
				const style = getComputedStyle(grid);
				const gapX = (Number.parseFloat(style.columnGap) || 0) * scale;
				const gapY = (Number.parseFloat(style.rowGap) || 0) * scale;
				const cellW = (rect.width - gapX * (columns - 1)) / columns;
				const cellH = (rect.height - gapY * (rows - 1)) / rows;
				const column = Math.min(
					columns - 1,
					Math.max(0, Math.floor((clientX - rect.left) / (cellW + gapX))),
				);
				const row = Math.min(
					rows - 1,
					Math.max(0, Math.floor((clientY - rect.top) / (cellH + gapY))),
				);
				const target = Math.min(count - 1, row * columns + column);
				const from = current.indexOf(id);
				if (from === -1 || from === target) return current;
				if (latest.current.haptics) void haptic("selection");
				return moveItem(current, from, target);
			});
		},
		[haptic],
	);

	const endPointerDrag = useCallback(
		(id: string) => {
			setDraggingId((current) => (current === id ? null : current));
			if (cancelDragRef.current) {
				cancelDragRef.current = false;
				setDraft(null);
				return;
			}
			commitDraft();
		},
		[commitDraft],
	);

	// Delete + undo ------------------------------------------------------------
	const removingRef = useRef(new Set<string>());

	const requestDelete = useCallback((id: string, focusAfter: boolean) => {
		if (removingRef.current.has(id)) return;
		removingRef.current.add(id);
		if (focusAfter) focusAfterDeleteRef.current.add(id);
		setRemoving(new Set(removingRef.current));
	}, []);

	const finishDelete = useCallback(
		(id: string) => {
			// onAnimationComplete can fire again on re-render; only the first counts.
			if (!removingRef.current.delete(id)) return;
			setRemoving(new Set(removingRef.current));
			const { items: current, onDelete: notify } = latest.current;
			const index = current.findIndex((item) => item.id === id);
			if (index === -1) return;
			const item = current[index] as T;
			const next = current.filter((entry) => entry.id !== id);
			commitItems(next);
			if (latest.current.haptics) void haptic("light");
			notify?.(id, item);
			if (undoMs > 0) {
				deleteKeyRef.current += 1;
				const key = deleteKeyRef.current;
				setDeletedStack((stack) => [...stack, { key, item, index }]);
				setUndoPaused(false);
			}
			announce(
				undoMs > 0
					? `${item.label} deleted. Undo is available.`
					: `${item.label} deleted.`,
			);
			if (focusAfterDeleteRef.current.delete(id)) {
				const neighbour = next[Math.min(index, next.length - 1)];
				focusIdRef.current = neighbour?.id ?? null;
			}
		},
		[commitItems, haptic, undoMs, announce],
	);

	const deleted = deletedStack.at(-1) ?? null;

	const stackRef = useRef(deletedStack);
	useLayoutEffect(() => {
		stackRef.current = deletedStack;
	});

	const undo = useCallback(() => {
		const stack = stackRef.current;
		const last = stack.at(-1);
		if (!last) return;
		stackRef.current = stack.slice(0, -1);
		setDeletedStack(stackRef.current);
		setUndoPaused(false);
		const current = latest.current.items;
		if (current.some((item) => item.id === last.item.id)) return;
		const next = current.slice();
		next.splice(Math.min(last.index, next.length), 0, last.item as T);
		commitItems(next);
		latest.current.onRestore?.(last.item.id, last.item as T);
		announce(`${last.item.label} restored.`);
		focusIdRef.current = last.item.id;
	}, [commitItems, announce]);

	// The undo window: restarts on every delete, pauses while the bar is hovered or focused.
	const remainingRef = useRef(undoMs);
	const windowKeyRef = useRef<number | null>(null);
	useEffect(() => {
		if (!deleted) return;
		if (windowKeyRef.current !== deleted.key) {
			windowKeyRef.current = deleted.key;
			remainingRef.current = undoMs;
		}
		if (undoPaused) return;
		const started = performance.now();
		const timer = window.setTimeout(() => {
			setDeletedStack([]);
		}, remainingRef.current);
		return () => {
			window.clearTimeout(timer);
			remainingRef.current = Math.max(
				0,
				remainingRef.current - (performance.now() - started),
			);
		};
	}, [deleted, undoPaused, undoMs]);

	// Moves focus after a delete or an undo, once the list has re-rendered.
	useLayoutEffect(() => {
		const id = focusIdRef.current;
		if (!id) return;
		const node = itemRefs.current.get(id);
		if (!node) return;
		focusIdRef.current = null;
		node.focus({ preventScroll: true });
	});

	// Keyboard -----------------------------------------------------------------
	const onItemKeyDown = useCallback(
		(event: KeyboardEvent<HTMLLIElement>, id: string) => {
			if (!editing || event.target !== event.currentTarget) return;
			const list = displayed;
			const index = list.findIndex((item) => item.id === id);
			if (index === -1) return;
			const columns = Math.max(1, columnsRef.current);
			const item = list[index] as JiggleModeItem;
			const total = list.length;
			let target: number | null = null;
			switch (event.key) {
				case "ArrowLeft":
					target = index - 1;
					break;
				case "ArrowRight":
					target = index + 1;
					break;
				case "ArrowUp":
					target = index - columns;
					break;
				case "ArrowDown":
					target = index + columns;
					break;
				case "Home":
					target = 0;
					break;
				case "End":
					target = total - 1;
					break;
			}

			if (event.key === " " || event.key === "Enter") {
				event.preventDefault();
				if (grabbedId === id) {
					setGrabbedId(null);
					grabStartRef.current = null;
					commitDraft();
					announce(
						`${item.label} dropped at position ${index + 1} of ${total}.`,
					);
				} else if (event.key === " ") {
					setGrabbedId(id);
					setRaisedId(id);
					grabStartRef.current = list.map((entry) => entry.id);
					setDraft(list.map((entry) => entry.id));
					announce(
						`${item.label} picked up, position ${index + 1} of ${total}. Use the arrow keys to move it, Space to drop, Escape to cancel.`,
					);
				}
				return;
			}

			if ((event.key === "Delete" || event.key === "Backspace") && !grabbedId) {
				if (item.deletable !== false) {
					event.preventDefault();
					requestDelete(id, true);
				}
				return;
			}

			if (target === null) return;
			event.preventDefault();
			const clamped = Math.min(total - 1, Math.max(0, target));
			if (grabbedId === id) {
				if (clamped === index) return;
				setDraft(moveItem(list, index, clamped).map((entry) => entry.id));
				focusIdRef.current = id;
				if (latest.current.haptics) void haptic("selection");
				announce(`Moved to position ${clamped + 1} of ${total}.`);
			} else {
				const next = list[clamped];
				if (next) itemRefs.current.get(next.id)?.focus();
			}
		},
		[
			editing,
			displayed,
			grabbedId,
			commitDraft,
			announce,
			requestDelete,
			haptic,
		],
	);

	const onRootKeyDown = (event: KeyboardEvent<HTMLDivElement>) => {
		if (
			(event.metaKey || event.ctrlKey) &&
			!event.shiftKey &&
			event.key.toLowerCase() === "z" &&
			deleted
		) {
			event.preventDefault();
			undo();
			return;
		}
		if (event.key !== "Escape" || event.defaultPrevented) return;
		if (grabbedId) {
			event.preventDefault();
			const item = displayed.find((entry) => entry.id === grabbedId);
			setGrabbedId(null);
			setDraft(null);
			focusIdRef.current = grabbedId;
			const start = grabStartRef.current?.indexOf(grabbedId) ?? 0;
			grabStartRef.current = null;
			announce(
				`Move cancelled. ${item?.label ?? "Item"} is back at position ${start + 1}.`,
			);
			return;
		}
		if (draggingId) {
			event.preventDefault();
			cancelDragRef.current = true;
			setDraft(null);
			return;
		}
		if (editing) {
			event.preventDefault();
			const focusInList = gridRef.current?.contains(document.activeElement);
			setEditing(false);
			// Tiles leave the tab order, so hand focus to the toggle.
			if (focusInList) toggleRef.current?.focus();
		}
	};

	const value: ContextValue = {
		listId,
		hintId,
		label,
		items: displayed,
		editing,
		setEditing,
		reduceMotion,
		renderItem: renderItem as ContextValue["renderItem"],
		longPressMs,
		removing,
		requestDelete,
		finishDelete,
		draggingId,
		raisedId,
		grabbedId,
		beginPointerDrag,
		movePointerDrag,
		endPointerDrag,
		onItemKeyDown,
		gridRef,
		columnsRef,
		itemRefs,
		toggleRef,
		deleted,
		undo,
		undoMs,
		undoPaused,
		setUndoPaused,
		announce,
	};

	return (
		<JiggleModeContext.Provider value={value}>
			<div
				data-slot="jiggle-mode"
				data-editing={editing ? "" : undefined}
				onKeyDown={onRootKeyDown}
				className={cn("flex flex-col gap-4", className)}
			>
				{children}
				<span id={hintId} className="sr-only">
					Press Space to pick up, arrow keys to move, Space to drop, Escape to
					cancel. Press Delete to remove.
				</span>
				<div aria-live="polite" aria-atomic="true" className="sr-only">
					{announcement}
				</div>
			</div>
		</JiggleModeContext.Provider>
	);
}

// Toggle ----------------------------------------------------------------------

export interface JiggleModeToggleProps
	extends Omit<ComponentProps<"button">, "children"> {
	/** Label while not editing, or a render function of the editing state. Defaults to "Edit". */
	children?: ReactNode | ((editing: boolean) => ReactNode);
	/** Label while editing. Defaults to "Done". */
	doneLabel?: ReactNode;
}

/**
 * The Edit / Done button. The label carries the state, so there is no
 * `aria-pressed`: with both, screen readers would say "Done, pressed". Both labels
 * are stacked in one grid cell, so swapping them never changes the button's width.
 */
function JiggleModeToggle({
	children = "Edit",
	doneLabel = "Done",
	className,
	onClick,
	...props
}: JiggleModeToggleProps) {
	const { editing, setEditing, toggleRef, listId } = useJiggleMode("Toggle");
	return (
		<button
			ref={toggleRef}
			type="button"
			data-slot="jiggle-mode-toggle"
			aria-controls={listId}
			onClick={(event) => {
				onClick?.(event);
				if (!event.defaultPrevented) setEditing(!editing);
			}}
			className={cn(
				"inline-grid h-8 cursor-pointer select-none items-center rounded-full px-3.5 font-medium text-[13px] outline-none transition-[background-color,color,box-shadow,scale] duration-150 [-webkit-tap-highlight-color:transparent] focus-visible:outline-2 focus-visible:outline-ring focus-visible:outline-solid focus-visible:outline-offset-2 active:scale-[0.97]",
				editing
					? "bg-foreground text-background"
					: "bg-muted text-foreground [@media(hover:hover)_and_(pointer:fine)]:hover:bg-muted/70",
				className,
			)}
			{...props}
		>
			{typeof children === "function" ? (
				children(editing)
			) : (
				<>
					<span
						aria-hidden={editing}
						className={cn(
							"col-start-1 row-start-1 text-center transition-opacity duration-150",
							editing && "opacity-0",
						)}
					>
						{children}
					</span>
					<span
						aria-hidden={!editing}
						className={cn(
							"col-start-1 row-start-1 text-center transition-opacity duration-150",
							!editing && "opacity-0",
						)}
					>
						{doneLabel}
					</span>
				</>
			)}
		</button>
	);
}

// Grid ------------------------------------------------------------------------

export interface JiggleModeGridProps
	extends Omit<ComponentProps<"ul">, "children"> {
	/** Number of columns. */
	columns?: number;
}

/** The list of tiles, laid out as a CSS grid. */
function JiggleModeGrid({
	columns = 3,
	className,
	style,
	...props
}: JiggleModeGridProps) {
	const context = useJiggleMode("Grid");
	const { gridRef, columnsRef, listId, label, items } = context;
	useLayoutEffect(() => {
		columnsRef.current = columns;
	});
	return (
		<ul
			ref={gridRef}
			id={listId}
			// biome-ignore lint/a11y/noRedundantRoles: Safari drops list semantics from styled lists.
			role="list"
			aria-label={label}
			data-slot="jiggle-mode-grid"
			className={cn(
				"relative grid list-none justify-items-center gap-x-4 gap-y-5 p-0",
				className,
			)}
			style={{
				gridTemplateColumns: `repeat(${columns}, minmax(0, 1fr))`,
				...style,
			}}
			{...props}
		>
			<AnimatePresence initial={false} mode="popLayout">
				{items.map((item, index) => (
					<JiggleModeTile key={item.id} item={item} index={index} />
				))}
			</AnimatePresence>
		</ul>
	);
}

function JiggleModeTile({
	item,
	index,
}: {
	item: JiggleModeItem;
	index: number;
}) {
	const {
		editing,
		reduceMotion,
		renderItem,
		longPressMs,
		removing,
		requestDelete,
		finishDelete,
		draggingId,
		raisedId,
		grabbedId,
		beginPointerDrag,
		movePointerDrag,
		endPointerDrag,
		onItemKeyDown,
		itemRefs,
		hintId,
		setEditing,
	} = useJiggleMode("Grid");
	const controls = useDragControls();
	const isRemoving = removing.has(item.id);
	const isDragging = draggingId === item.id;
	const isGrabbed = grabbedId === item.id;
	const lifted = isDragging || isGrabbed;
	const deletable = item.deletable !== false;

	const press = useRef<{
		x: number;
		y: number;
		touch: boolean;
		timer: number | null;
		armed: boolean;
	} | null>(null);
	const suppressClick = useRef(false);

	const { delay, direction } = useMemo(() => {
		const hash = hashOf(item.id);
		return {
			delay: ((hash % 1000) / 1000) * (WIGGLE_MAX_DELAY_MS / 1000),
			direction: (hash >> 10) % 2 === 0 ? 1 : -1,
		};
	}, [item.id]);

	const clearPress = () => {
		if (press.current?.timer) window.clearTimeout(press.current.timer);
		press.current = null;
	};
	useEffect(
		() => () => {
			if (press.current?.timer) window.clearTimeout(press.current.timer);
		},
		[],
	);

	const onPointerDown = (event: PointerEvent<HTMLLIElement>) => {
		suppressClick.current = false;
		if (event.button !== 0 || isRemoving) return;
		const touch = event.pointerType === "touch";
		const state = {
			x: event.clientX,
			y: event.clientY,
			touch,
			timer: null as number | null,
			armed: editing,
		};
		if (!editing && longPressMs > 0) {
			state.timer = window.setTimeout(() => {
				state.timer = null;
				state.armed = true;
				suppressClick.current = true;
				setEditing(true);
			}, longPressMs);
		}
		press.current = state;
	};

	const onPointerMove = (event: PointerEvent<HTMLLIElement>) => {
		const state = press.current;
		if (!state) return;
		const distance = Math.hypot(
			event.clientX - state.x,
			event.clientY - state.y,
		);
		if (!state.armed) {
			if (distance > (state.touch ? TOUCH_SLOP : MOUSE_SLOP)) clearPress();
			return;
		}
		if (distance > MOUSE_SLOP && !isDragging) {
			clearPress();
			suppressClick.current = true;
			controls.start(event);
		}
	};

	const isLongPressPending = () => Boolean(press.current?.timer);

	// Looping keyframes don't start on a mount render, so a grid that mounts in
	// jiggle mode starts wiggling one commit later, like entering it.
	const [mounted, setMounted] = useState(false);
	useEffect(() => setMounted(true), []);
	const wiggling =
		mounted && editing && !reduceMotion && !lifted && !isRemoving;
	const sweep = WIGGLE_SWEEP_MS / 1000;

	return (
		<motion.li
			ref={(node: HTMLLIElement | null) => {
				if (node) itemRefs.current.set(item.id, node);
				else itemRefs.current.delete(item.id);
			}}
			layout
			data-slot="jiggle-mode-item"
			data-editing={editing ? "" : undefined}
			data-dragging={lifted ? "" : undefined}
			aria-label={item.label}
			aria-describedby={editing ? hintId : undefined}
			tabIndex={editing ? 0 : undefined}
			drag={editing && !isRemoving}
			dragControls={controls}
			dragListener={false}
			dragSnapToOrigin
			dragMomentum={false}
			dragElastic={0}
			onDragStart={() => beginPointerDrag(item.id)}
			onDrag={(
				event: globalThis.PointerEvent | MouseEvent | TouchEvent,
				info: PanInfo,
			) => {
				const point =
					"clientX" in event
						? { x: event.clientX, y: event.clientY }
						: {
								x: info.point.x - window.scrollX,
								y: info.point.y - window.scrollY,
							};
				movePointerDrag(item.id, point.x, point.y);
			}}
			onDragEnd={() => endPointerDrag(item.id)}
			onPointerDown={onPointerDown}
			onPointerMove={onPointerMove}
			onPointerUp={() => {
				if (!isLongPressPending()) {
					press.current = null;
					return;
				}
				clearPress();
			}}
			onPointerCancel={clearPress}
			onContextMenu={(event) => {
				// A touch long-press would otherwise open the system menu.
				if (press.current?.touch || editing) event.preventDefault();
			}}
			onClickCapture={(event) => {
				if (suppressClick.current) {
					suppressClick.current = false;
					event.preventDefault();
					event.stopPropagation();
				}
			}}
			onKeyDown={(event) => onItemKeyDown(event, item.id)}
			initial={reduceMotion ? { opacity: 0 } : { opacity: 0, scale: 0 }}
			animate={{
				opacity: isRemoving ? 0 : 1,
				scale: isRemoving
					? reduceMotion
						? 1
						: 0
					: lifted && !reduceMotion
						? 1.05
						: 1,
				filter: lifted ? LIFT_SHADOW : REST_SHADOW,
			}}
			exit={{
				opacity: 0,
				scale: reduceMotion ? 1 : 0,
				transition: { duration: DELETE_MS / 1000, ease: [0.4, 0, 1, 1] },
			}}
			transition={{
				layout: reduceMotion ? { duration: 0 } : layoutSpring,
				opacity: { duration: DELETE_MS / 1000, ease: "easeOut" },
				scale: isRemoving
					? { duration: DELETE_MS / 1000, ease: [0.4, 0, 1, 1] }
					: liftSpring,
				filter: { duration: 0.18 },
			}}
			onAnimationComplete={(definition) => {
				if (
					isRemoving &&
					typeof definition === "object" &&
					definition !== null &&
					"opacity" in definition &&
					definition.opacity === 0
				) {
					finishDelete(item.id);
				}
			}}
			style={{
				zIndex: lifted ? 30 : raisedId === item.id ? 2 : 1,
				touchAction: editing ? "none" : undefined,
			}}
			className={cn(
				"relative select-none rounded-[1.4rem] outline-none [-webkit-tap-highlight-color:transparent] [-webkit-touch-callout:none] focus-visible:outline-2 focus-visible:outline-ring focus-visible:outline-solid focus-visible:outline-offset-4",
				editing && "cursor-grab",
				isDragging && "cursor-grabbing",
			)}
		>
			<motion.div
				data-slot="jiggle-mode-wiggle"
				animate={
					wiggling
						? {
								rotate: [0, WIGGLE_DEG * direction, -WIGGLE_DEG * direction, 0],
								scale: 0.98,
							}
						: { rotate: 0, scale: 1 }
				}
				transition={
					wiggling
						? {
								rotate: {
									duration: sweep * 2,
									times: [0, 0.25, 0.75, 1],
									// Keeps velocity continuous through upright between loops.
									ease: ["easeOut", "easeInOut", "easeIn"],
									repeat: Number.POSITIVE_INFINITY,
									delay,
								},
								scale: { type: "spring", stiffness: 500, damping: 30 },
							}
						: { rotate: settle, scale: settle }
				}
				className={cn(
					"relative rounded-[1.4rem]",
					editing &&
						reduceMotion &&
						"outline-dashed outline-1 outline-foreground/35 outline-offset-4",
				)}
			>
				<div inert={editing ? true : undefined}>
					{renderItem(item, { editing, dragging: lifted, index })}
				</div>
				<AnimatePresence>
					{editing && deletable && !isRemoving ? (
						<motion.button
							key="badge"
							type="button"
							data-slot="jiggle-mode-delete"
							aria-label={`Delete ${item.label}`}
							initial={reduceMotion ? { opacity: 0 } : { scale: 0, opacity: 0 }}
							animate={{ scale: 1, opacity: 1 }}
							exit={
								reduceMotion
									? { opacity: 0, transition: { duration: 0.12 } }
									: {
											scale: 0,
											opacity: 0,
											// A tween: the spring would overshoot past 0 and mirror the badge.
											transition: { duration: 0.14, ease: "easeIn" },
										}
							}
							transition={
								reduceMotion
									? { duration: 0.12 }
									: { ...badgeSpring, opacity: { duration: 0.1 } }
							}
							onPointerDown={(event) => event.stopPropagation()}
							onClick={(event) => {
								event.stopPropagation();
								requestDelete(item.id, true);
							}}
							className={cn(
								"absolute -top-2 -left-2 z-10 grid size-[22px] cursor-pointer place-items-center rounded-full",
								"bg-zinc-700/90 text-white shadow-[0_1px_3px_rgb(0_0_0/0.25)] ring-1 ring-white/70 backdrop-blur-sm",
								"dark:bg-zinc-200/95 dark:text-zinc-900 dark:ring-black/40",
								"outline-none [-webkit-tap-highlight-color:transparent] focus-visible:outline-2 focus-visible:outline-ring focus-visible:outline-solid focus-visible:outline-offset-2",
								// A 40px hit area around the 22px badge.
								"before:absolute before:-inset-[9px] before:rounded-full before:content-['']",
							)}
						>
							<svg
								viewBox="0 0 12 12"
								aria-hidden="true"
								className="size-2.5"
								fill="none"
								stroke="currentColor"
								strokeWidth={2}
								strokeLinecap="round"
							>
								<path d="M2.5 6h7" />
							</svg>
						</motion.button>
					) : null}
				</AnimatePresence>
			</motion.div>
		</motion.li>
	);
}

// Undo ------------------------------------------------------------------------

export interface JiggleModeUndoProps
	extends Omit<ComponentProps<"div">, "children"> {
	/** Text before the item name. Defaults to "Deleted". */
	deletedLabel?: string;
	/** Label of the undo button. Defaults to "Undo". */
	undoLabel?: string;
}

/**
 * Shows the last delete with an Undo button and a countdown line. It keeps its
 * height when empty, so the layout never shifts. Hovering or focusing it
 * pauses the countdown.
 */
function JiggleModeUndo({
	deletedLabel = "Deleted",
	undoLabel = "Undo",
	className,
	...props
}: JiggleModeUndoProps) {
	const { deleted, undo, undoMs, undoPaused, setUndoPaused, reduceMotion } =
		useJiggleMode("Undo");
	const progress = useMotionValue(1);

	useEffect(() => {
		if (!deleted) return;
		progress.set(1);
	}, [deleted, progress]);

	useEffect(() => {
		if (!deleted || undoPaused) return;
		const remaining = progress.get() * undoMs;
		const controls = animate(progress, 0, {
			duration: remaining / 1000,
			ease: "linear",
		});
		return () => controls.stop();
	}, [deleted, undoPaused, undoMs, progress]);

	if (undoMs <= 0) return null;

	return (
		<div
			data-slot="jiggle-mode-undo"
			className={cn(
				"relative flex h-10 items-center justify-center",
				className,
			)}
			{...props}
		>
			<AnimatePresence>
				{deleted ? (
					<motion.div
						key="undo"
						role="group"
						aria-label="Undo delete"
						initial={
							reduceMotion ? { opacity: 0 } : { opacity: 0, y: 8, scale: 0.96 }
						}
						animate={{ opacity: 1, y: 0, scale: 1 }}
						exit={
							reduceMotion ? { opacity: 0 } : { opacity: 0, y: 6, scale: 0.97 }
						}
						transition={{ type: "spring", stiffness: 520, damping: 36 }}
						onPointerEnter={() => setUndoPaused(true)}
						onPointerLeave={() => setUndoPaused(false)}
						onFocus={() => setUndoPaused(true)}
						onBlur={(event) => {
							if (!event.currentTarget.contains(event.relatedTarget)) {
								setUndoPaused(false);
							}
						}}
						className="relative flex h-9 items-center gap-3 overflow-hidden rounded-full border border-border/70 bg-popover py-1 pr-1 pl-4 text-popover-foreground shadow-[0_6px_20px_-6px_rgb(0_0_0/0.18)] dark:shadow-[0_6px_20px_-6px_rgb(0_0_0/0.6)]"
					>
						<span className="max-w-48 truncate text-[13px]">
							<span className="text-muted-foreground">{deletedLabel} </span>
							<span className="font-medium">{deleted.item.label}</span>
						</span>
						<button
							type="button"
							data-slot="jiggle-mode-undo-button"
							onClick={undo}
							className="h-7 cursor-pointer rounded-full bg-muted px-3 font-medium text-[12.5px] outline-none transition-[background-color,scale] duration-150 [-webkit-tap-highlight-color:transparent] focus-visible:outline-2 focus-visible:outline-ring focus-visible:outline-solid focus-visible:outline-offset-1 active:scale-[0.96] [@media(hover:hover)_and_(pointer:fine)]:hover:bg-muted/70"
						>
							{undoLabel}
						</button>
						<motion.span
							aria-hidden="true"
							style={{ scaleX: progress }}
							className="absolute inset-x-0 bottom-0 h-[2px] origin-left bg-foreground/25"
						/>
					</motion.div>
				) : null}
			</AnimatePresence>
		</div>
	);
}

type JiggleModeComponent = (<T extends JiggleModeItem>(
	props: JiggleModeProps<T>,
) => ReactNode) & {
	Toggle: typeof JiggleModeToggle;
	Grid: typeof JiggleModeGrid;
	Undo: typeof JiggleModeUndo;
};

/** An iOS-style edit mode for grids: items wiggle, show delete badges, and drag to reorder. */
const JiggleMode = Object.assign(JiggleModeRoot, {
	Toggle: JiggleModeToggle,
	Grid: JiggleModeGrid,
	Undo: JiggleModeUndo,
}) as JiggleModeComponent;

export { JiggleMode, JiggleModeGrid, JiggleModeToggle, JiggleModeUndo };
