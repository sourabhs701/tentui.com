"use client";

import { useReducedMotion, useReducedMotionConfig } from "motion/react";
import {
	type ComponentProps,
	createContext,
	type KeyboardEvent,
	type MouseEvent,
	type PointerEvent as ReactPointerEvent,
	use,
	useEffect,
	useId,
	useLayoutEffect,
	useMemo,
	useRef,
	useState,
} from "react";
import { useWebHaptics } from "web-haptics/react";

import { cn } from "@/lib/utils";

/* -------------------------------------------------------------------------- */
/*                                   Types                                    */
/* -------------------------------------------------------------------------- */

export interface MagneticDropEvent {
	/** Id of the item that was dropped. */
	itemId: string;
	/** Id of the target it was dropped on. */
	targetId: string;
	/** Id of the target the item came from, or `null` if it wasn't in one. */
	from: string | null;
}

/** `ready`: something it accepts is being dragged. `armed`: letting go now drops here. */
export type MagneticTargetState = "idle" | "ready" | "armed" | "rejected";

export interface MagneticDropzoneProps extends ComponentProps<"div"> {
	/** Called when an item is dropped on a target. Move the item in your state here; it springs from where it was let go to where it renders next. */
	onItemDrop?: (event: MagneticDropEvent) => void;
	/** How close an item has to be, in px, before a target starts to reach for it. */
	range?: number;
	/** How far a target's edge can reach, in px. Once the edge touches the item, letting go drops it in. */
	stretch?: number;
	/** Turns dragging off for every item. */
	disabled?: boolean;
	/** Haptic taps when a target takes hold of an item and when the item lands (where supported). */
	haptics?: boolean;
}

export interface MagneticDropzoneItemProps
	extends Omit<ComponentProps<"div">, "id"> {
	/** Unique id of the item, passed to `onItemDrop` and `accepts`. */
	id: string;
	/** Accessible name, also used in announcements. */
	label: string;
	/** Keeps the item where it is. */
	disabled?: boolean;
}

export interface MagneticDropzoneTargetProps
	extends Omit<ComponentProps<"div">, "id"> {
	/** Unique id of the target, passed to `onItemDrop`. */
	id: string;
	/** Accessible name, also used in announcements. */
	label: string;
	/** Which items the target takes. It bends away from the others. Defaults to all items, or none when `onFiles` is set. */
	accepts?: (itemId: string) => boolean;
	/** Makes the target take files dragged in from the desktop, and files picked with `MagneticDropzoneBrowse`. */
	onFiles?: (files: File[]) => void;
	/** File types for `onFiles`, in the format of an input's `accept`: `"image/*,application/pdf"`. Other files are left out. */
	accept?: string;
	/** Take more than one file at a time. */
	multiple?: boolean;
	/** Overrides the root's `stretch` for this target. `0` keeps its edge still. */
	stretch?: number;
	/** The target ignores every drag. */
	disabled?: boolean;
}

export type MagneticDropzoneBrowseProps = ComponentProps<"button">;

/* -------------------------------------------------------------------------- */
/*                                   Tuning                                   */
/* -------------------------------------------------------------------------- */

const DEFAULT_RANGE = 120;
const DEFAULT_STRETCH = 20;
/** Movement before a mouse press becomes a drag. */
const DRAG_SLOP = 4;
/** Hold before a touch drag starts, so swipes still scroll the page. */
const TOUCH_HOLD_MS = 180;
/** A target that has hold of an item keeps it this many px longer. */
const RELEASE_SLACK = 4;
/** Release speed (px/s) from which an item counts as thrown. */
const THROW_SPEED = 500;
/** Seconds of travel added to a throw to find where it is headed. */
const THROW_TIME = 0.12;
const VELOCITY_WINDOW_MS = 80;
/** Spacing of the points along a target's outline, in px. */
const OUTLINE_STEP = 5;
/** Share of the reach a rejecting target backs away by. */
const REPEL = 0.45;
const LIFT_SCALE = 1.04;
/** Firefox can leave 350ms (+/- 200) between dragover events. */
const FILE_DRAG_TIMEOUT_MS = 700;
/** Half size of the box that stands in for dragged files. */
const FILE_HALF = 10;

type SpringConfig = readonly [stiffness: number, damping: number];
/** Following the item: quick, barely any overshoot. */
const FOLLOW: SpringConfig = [520, 36];
/** Let go: the edge snaps back and wobbles out. */
const RECOIL: SpringConfig = [460, 15];
const SWELL: SpringConfig = [420, 17];
/** Item landing or going home. Slightly underdamped: it arrives with momentum. */
const SETTLE: SpringConfig = [380, 30];
const LIFT: SpringConfig = [600, 40];
/** Outward speed (px/s) an outline gets when an item lands in it. */
const GULP = 95;

const INTERACTIVE =
	"input, textarea, select, button, a[href], [contenteditable=''], [contenteditable=true], [data-no-drag]";

/** What takes a dropped file without any script. */
const NATIVE_FILE_TARGET = "input[type=file]:enabled, :read-write";

const clamp = (value: number, min: number, max: number) =>
	Math.min(Math.max(value, min), max);

/* -------------------------------------------------------------------------- */
/*                                  Geometry                                  */
/* -------------------------------------------------------------------------- */

interface Spring {
	x: number;
	v: number;
}

const spring = (x = 0): Spring => ({ x, v: 0 });

function step(
	s: Spring,
	target: number,
	[stiffness, damping]: SpringConfig,
	dt: number,
) {
	s.v += ((target - s.x) * stiffness - s.v * damping) * dt;
	s.x += s.v * dt;
}

const isAtRest = (s: Spring, target = 0) =>
	Math.abs(s.x - target) < 0.05 && Math.abs(s.v) < 2;

function reset(s: Spring, x = 0) {
	s.x = x;
	s.v = 0;
}

/** A point on a target's outline and the direction that faces outward there. */
interface OutlinePoint {
	x: number;
	y: number;
	nx: number;
	ny: number;
}

/** Points along a rounded rectangle, clockwise from the top left. */
function outlineOf(
	width: number,
	height: number,
	radius: number,
	inset: number,
): OutlinePoint[] {
	const r = Math.max(Math.min(radius, width / 2, height / 2) - inset, 0);
	const left = inset;
	const top = inset;
	const right = width - inset;
	const bottom = height - inset;
	const points: OutlinePoint[] = [];

	const side = (
		x1: number,
		y1: number,
		x2: number,
		y2: number,
		nx: number,
		ny: number,
	) => {
		const length = Math.hypot(x2 - x1, y2 - y1);
		const count = Math.max(Math.round(length / OUTLINE_STEP), 1);
		for (let i = 0; i <= count; i++) {
			const t = i / count;
			points.push({ x: x1 + (x2 - x1) * t, y: y1 + (y2 - y1) * t, nx, ny });
		}
	};
	const corner = (cx: number, cy: number, from: number) => {
		const count = Math.max(Math.round((r * Math.PI) / 2 / OUTLINE_STEP), 4);
		for (let i = 1; i < count; i++) {
			const angle = from + (i / count) * (Math.PI / 2);
			const nx = Math.cos(angle);
			const ny = Math.sin(angle);
			points.push({ x: cx + nx * r, y: cy + ny * r, nx, ny });
		}
	};

	side(left + r, top, right - r, top, 0, -1);
	corner(right - r, top + r, -Math.PI / 2);
	side(right, top + r, right, bottom - r, 1, 0);
	corner(right - r, bottom - r, 0);
	side(right - r, bottom, left + r, bottom, 0, 1);
	corner(left + r, bottom - r, Math.PI / 2);
	side(left, bottom - r, left, top + r, -1, 0);
	corner(left + r, top + r, Math.PI);
	return points;
}

/**
 * A closed path through the points with every bend rounded off. Points on a
 * straight run are left out: one long line renders cleaner than many short ones.
 */
function smoothPath(xs: number[], ys: number[]) {
	const kept: number[] = [];
	for (let i = 0; i < xs.length; i++) {
		const a = kept.length > 0 ? kept[kept.length - 1] : xs.length - 1;
		const b = (i + 1) % xs.length;
		const dx = xs[b] - xs[a];
		const dy = ys[b] - ys[a];
		const offLine = Math.abs(dx * (ys[i] - ys[a]) - dy * (xs[i] - xs[a]));
		if (offLine > 0.02 * Math.hypot(dx, dy)) kept.push(i);
	}

	/** The point a little way from bend `i` towards bend `j`. */
	const near = (i: number, j: number) => {
		const dx = xs[j] - xs[i];
		const dy = ys[j] - ys[i];
		const length = Math.hypot(dx, dy) || 1;
		const t = Math.min(OUTLINE_STEP / 2 / length, 0.5);
		return `${(xs[i] + dx * t).toFixed(2)} ${(ys[i] + dy * t).toFixed(2)}`;
	};
	let path = "";
	for (let n = 0; n < kept.length; n++) {
		const before = kept[(n + kept.length - 1) % kept.length];
		const i = kept[n];
		const after = kept[(n + 1) % kept.length];
		path += `${n === 0 ? "M" : "L"}${near(i, before)}Q${xs[i].toFixed(2)} ${ys[i].toFixed(2)} ${near(i, after)}`;
	}
	return `${path}Z`;
}

/** Matches a file against an input-style `accept` list. Without a name (mid-drag) extensions can't be ruled out. */
function matchesAccept(
	accept: string | undefined,
	type: string,
	name?: string,
) {
	const rules = accept
		?.split(",")
		.map((rule) => rule.trim().toLowerCase())
		.filter(Boolean);
	if (!rules?.length) return true;
	return rules.some((rule) => {
		if (rule.startsWith("."))
			return name === undefined || name.toLowerCase().endsWith(rule);
		if (rule === "*" || rule === "*/*") return true;
		if (!type) return name === undefined;
		if (rule.endsWith("/*"))
			return type.toLowerCase().startsWith(rule.slice(0, -1));
		return type.toLowerCase() === rule;
	});
}

/* -------------------------------------------------------------------------- */
/*                                   Field                                    */
/* -------------------------------------------------------------------------- */

/** What React renders from. Everything that changes per frame stays in the field. */
interface Snapshot {
	mode: "idle" | "drag" | "pick" | "files";
	itemId: string | null;
	/** Target the item is in right now. */
	from: string | null;
	/** Target that has hold of the item. */
	targetId: string | null;
	/** MIME types of dragged files. */
	fileTypes: string[];
}

const IDLE: Snapshot = {
	mode: "idle",
	itemId: null,
	from: null,
	targetId: null,
	fileTypes: [],
};

interface TargetOptions {
	label: string;
	accepts?: (itemId: string) => boolean;
	onFiles?: (files: File[]) => void;
	accept?: string;
	multiple?: boolean;
	stretch?: number;
	disabled?: boolean;
}

function targetTakes(
	target: TargetOptions,
	mode: Snapshot["mode"],
	itemId: string | null,
	fileTypes: string[],
) {
	if (target.disabled) return false;
	if (mode === "files")
		return (
			Boolean(target.onFiles) &&
			(fileTypes.length === 0 ||
				fileTypes.some((type) => matchesAccept(target.accept, type)))
		);
	if (itemId === null) return false;
	return target.accepts ? target.accepts(itemId) : !target.onFiles;
}

/** Whether a target takes part in the current drag at all. File targets sit out item drags, and the other way round. */
function targetReacts(target: TargetOptions, mode: Snapshot["mode"]) {
	if (target.disabled || mode === "idle") return false;
	if (mode === "files") return Boolean(target.onFiles);
	return Boolean(target.accepts) || !target.onFiles;
}

interface ItemBody {
	id: string;
	el: HTMLElement;
	label: string;
	targetId: string | null;
	x: Spring;
	y: Spring;
	scale: Spring;
	/** Set while flying into a target, so the landing can be felt once. */
	landing: boolean;
	moving: boolean;
	/** Resting centre, in root px. Refreshed each frame while the item moves. */
	homeX: number;
	homeY: number;
}

interface TargetBody {
	id: string;
	el: HTMLElement;
	surface: HTMLElement;
	content: HTMLElement;
	path: SVGPathElement;
	options: TargetOptions;
	/** Box in root px. */
	left: number;
	top: number;
	width: number;
	height: number;
	outline: OutlinePoint[];
	outlineKey: string;
	/** Where on the outline the pull acts, in target px. */
	anchorX: number;
	anchorY: number;
	/** Pull of the edge at the anchor. */
	pullX: Spring;
	pullY: Spring;
	/** Shift of the whole target. */
	leanX: Spring;
	leanY: Spring;
	/** How far the whole outline is pushed outward. */
	swell: Spring;
	/** Offset last written to the content. */
	contentX: number;
	contentY: number;
	/** Width of the bulge. */
	spread: number;
	live: boolean;
	/** Last direction towards the item, kept while they overlap. */
	dirX: number;
	dirY: number;
	/** Distance to the item this frame; Infinity when out of the running. */
	gap: number;
	goal: { pullX: number; pullY: number; leanX: number; leanY: number };
}

interface Held {
	x: number;
	y: number;
	halfW: number;
	halfH: number;
}

interface Drag {
	mode: "drag" | "pick" | "files";
	itemId: string | null;
	from: string | null;
	targetId: string | null;
	fileTypes: string[];
	/** Pointer, in client px. */
	clientX: number;
	clientY: number;
	/** Elements under dragged files, innermost first. */
	path: EventTarget[];
	/** From the pointer to the item's centre, in root px. */
	grabX: number;
	grabY: number;
	samples: { t: number; x: number; y: number }[];
	keyboard: boolean;
}

/** What a field would do with dragged files, to compare with the other fields on the page. */
interface FileBid {
	/** Target that could take them. */
	targetId: string | null;
	/** Client px from the pointer to that target. Lower wins. */
	score: number;
	/** Target right under the pointer, whether it takes them or not. */
	over: HTMLElement | null;
}

interface Press {
	itemId: string;
	pointerId: number;
	startX: number;
	startY: number;
	startTime: number;
	holdTimer?: ReturnType<typeof setTimeout>;
}

interface PendingDrop {
	itemId: string;
	targetId: string;
	/** Centre of every item on screen right before the drop was reported. */
	centres: Map<string, { x: number; y: number }>;
	velocity: { x: number; y: number };
	ghost: HTMLElement;
	keyboard: boolean;
}

interface FieldOptions {
	range: number;
	stretch: number;
	disabled: boolean;
	reducedMotion: boolean;
	onItemDrop?: (event: MagneticDropEvent) => void;
	onSnapshot: (snapshot: Snapshot) => void;
	announce: (message: string) => void;
	haptic: (kind: "selection" | "light" | "soft") => void;
}

/**
 * The physics and gestures behind the dropzone. It lives outside React: targets
 * are bent and items are moved with direct style writes on one frame loop, and
 * React only hears about a drag starting, changing target, or ending.
 */
class MagneticField {
	/** Every field on the page. A file drag belongs to all of them until it is dropped. */
	private static readonly fields = new Set<MagneticField>();
	private static fileTimer?: ReturnType<typeof setTimeout>;

	private root: HTMLElement | null = null;
	private readonly items = new Map<string, ItemBody>();
	private readonly targets = new Map<string, TargetBody>();
	private options: FieldOptions | null = null;
	private press: Press | null = null;
	private drag: Drag | null = null;
	private pending: PendingDrop | null = null;
	private frame = 0;
	private lastFrame = 0;
	private rootLeft = 0;
	private rootTop = 0;
	/** Client px per root px, for a root inside a CSS zoom or scale. */
	private zoom = 1;
	private bid: FileBid | null = null;
	private swallowClick = false;
	/** The last input was a pointer, not a key. Tracked while an item is picked up. */
	private pointing = false;

	configure(options: FieldOptions) {
		this.options = options;
	}

	attach(root: HTMLElement) {
		this.root = root;
		const block = (event: TouchEvent) => {
			if (this.drag?.mode === "drag" && event.cancelable)
				event.preventDefault();
		};
		root.addEventListener("touchmove", block, { passive: false });
		if (MagneticField.fields.size === 0) MagneticField.listenForFiles();
		MagneticField.fields.add(this);
		return () => {
			root.removeEventListener("touchmove", block);
			MagneticField.fields.delete(this);
			if (MagneticField.fields.size === 0) MagneticField.unlistenForFiles();
			this.unlisten();
			this.unlistenPick();
			clearTimeout(this.press?.holdTimer);
			cancelAnimationFrame(this.frame);
			this.frame = 0;
			this.press = null;
			this.drag = null;
			this.bid = null;
			this.pending = null;
			this.root = null;
		};
	}

	addItem(id: string, el: HTMLElement, label: string, targetId: string | null) {
		const item: ItemBody = {
			id,
			el,
			label,
			targetId,
			x: spring(),
			y: spring(),
			scale: spring(1),
			landing: false,
			moving: false,
			homeX: 0,
			homeY: 0,
		};
		this.items.set(id, item);
		return () => {
			if (this.items.get(id) !== item) return;
			this.items.delete(id);
			if (this.drag?.itemId === id) this.stop();
		};
	}

	addTarget(
		id: string,
		el: HTMLElement,
		surface: HTMLElement,
		content: HTMLElement,
		path: SVGPathElement,
		options: TargetOptions,
	) {
		const target: TargetBody = {
			id,
			el,
			surface,
			content,
			path,
			options,
			left: 0,
			top: 0,
			width: 0,
			height: 0,
			outline: [],
			outlineKey: "",
			anchorX: 0,
			anchorY: 0,
			pullX: spring(),
			pullY: spring(),
			leanX: spring(),
			leanY: spring(),
			swell: spring(),
			contentX: 0,
			contentY: 0,
			spread: 24,
			live: false,
			dirX: 0,
			dirY: 0,
			gap: Number.POSITIVE_INFINITY,
			goal: { pullX: 0, pullY: 0, leanX: 0, leanY: 0 },
		};
		this.targets.set(id, target);
		return () => {
			if (this.targets.get(id) !== target) return;
			this.targets.delete(id);
			if (this.drag?.targetId === id) this.arm(null);
		};
	}

	setItemLabel(id: string, label: string) {
		const item = this.items.get(id);
		if (item) item.label = label;
	}

	setTargetOptions(id: string, options: TargetOptions) {
		const target = this.targets.get(id);
		if (target) target.options = options;
	}

	/* ------------------------------- pointer -------------------------------- */

	pointerDown(id: string, event: ReactPointerEvent<HTMLElement>) {
		this.swallowClick = false;
		if (event.button !== 0 || this.press || this.options?.disabled) return;
		if (this.drag && this.drag.mode !== "pick") return;
		if (isFromControl(event.target, event.currentTarget)) return;

		const press: Press = {
			itemId: id,
			pointerId: event.pointerId,
			startX: event.clientX,
			startY: event.clientY,
			startTime: performance.now(),
		};
		if (event.pointerType === "touch")
			press.holdTimer = setTimeout(() => {
				press.holdTimer = undefined;
				this.lift(press, press.startX, press.startY);
			}, TOUCH_HOLD_MS);
		this.press = press;
		window.addEventListener("pointermove", this.onPointerMove);
		window.addEventListener("pointerup", this.onPointerUp);
		window.addEventListener("pointercancel", this.onPointerCancel);
		window.addEventListener("keydown", this.onDragKey, true);
	}

	private unlisten() {
		window.removeEventListener("pointermove", this.onPointerMove);
		window.removeEventListener("pointerup", this.onPointerUp);
		window.removeEventListener("pointercancel", this.onPointerCancel);
		window.removeEventListener("keydown", this.onDragKey, true);
	}

	private endPress() {
		clearTimeout(this.press?.holdTimer);
		this.press = null;
		this.unlisten();
	}

	private lift(press: Press, clientX: number, clientY: number) {
		const item = this.items.get(press.itemId);
		if (!item) return;
		if (this.drag) this.stop();
		this.measureRoot();
		this.measureTargets();
		this.measureHome(item);
		// Grabbed mid-flight: pick it up where it is, not where it was going.
		const x = item.homeX + item.x.x;
		const y = item.homeY + item.y.x;
		const pointer = this.toRoot(press.startX, press.startY);
		item.landing = false;
		this.begin({
			mode: "drag",
			itemId: item.id,
			from: item.targetId,
			targetId: null,
			fileTypes: [],
			clientX,
			clientY,
			path: [],
			grabX: x - pointer.x,
			grabY: y - pointer.y,
			// Browsers send one move per frame, so a quick flick may be over in
			// two. Counting from the press keeps its speed.
			samples: [
				{ t: press.startTime, x: press.startX, y: press.startY },
				{ t: performance.now(), x: clientX, y: clientY },
			],
			keyboard: false,
		});
		this.options?.haptic("light");
	}

	private readonly onPointerMove = (event: PointerEvent) => {
		const { press, drag } = this;
		if (press?.pointerId !== event.pointerId) return;
		if (drag?.mode !== "drag") {
			const moved = Math.hypot(
				event.clientX - press.startX,
				event.clientY - press.startY,
			);
			if (moved < DRAG_SLOP) return;
			// A touch that moves before the hold is a scroll.
			if (press.holdTimer !== undefined) {
				this.endPress();
				return;
			}
			this.lift(press, event.clientX, event.clientY);
			return;
		}
		this.track(drag, event);
	};

	private track(drag: Drag, { clientX, clientY }: PointerEvent) {
		drag.clientX = clientX;
		drag.clientY = clientY;
		const now = performance.now();
		drag.samples.push({ t: now, x: clientX, y: clientY });
		while (drag.samples[0].t < now - VELOCITY_WINDOW_MS) drag.samples.shift();
	}

	private readonly onPointerUp = (event: PointerEvent) => {
		if (this.press?.pointerId !== event.pointerId) return;
		const { drag } = this;
		this.endPress();
		if (drag?.mode !== "drag" || drag.itemId === null) return;
		this.swallowNextClick();
		if (event.clientX !== drag.clientX || event.clientY !== drag.clientY)
			this.track(drag, event);

		// Aim from the final pointer position, not from the last frame.
		this.measureRoot();
		this.measureTargets();
		const held = this.held(drag);
		if (!held) return;
		this.aim(drag, held);
		const velocity = this.velocity(drag);
		const caught = drag.targetId ?? this.throwTarget(drag, held, velocity);
		if (caught !== null) {
			this.commit(drag.itemId, caught, velocity, false);
			return;
		}
		const over = this.claimedBy(drag, held);
		this.sendHome(drag.itemId, velocity);
		if (over)
			this.say(
				`${over.options.label} doesn't take ${this.nameOf(drag.itemId)}.`,
			);
		this.stop();
	};

	private readonly onPointerCancel = (event: PointerEvent) => {
		if (this.press?.pointerId !== event.pointerId) return;
		this.endPress();
		if (this.drag?.mode === "drag") this.cancel();
	};

	private readonly onDragKey = (event: globalThis.KeyboardEvent) => {
		if (event.key !== "Escape" || this.drag?.mode !== "drag") return;
		event.preventDefault();
		event.stopPropagation();
		this.endPress();
		// The button is still down. Letting go of it must not count as a click.
		window.addEventListener("pointerup", () => this.swallowNextClick(), {
			once: true,
		});
		this.cancel();
	};

	/** The click a drag ends with, if any, comes right after its pointerup. */
	private swallowNextClick() {
		this.swallowClick = true;
		setTimeout(() => {
			this.swallowClick = false;
		});
	}

	private velocity(drag: Drag) {
		const first = drag.samples[0];
		const last = drag.samples[drag.samples.length - 1];
		const now = performance.now();
		// A pause before letting go means there is no throw left in it.
		if (
			!first ||
			now - last.t > VELOCITY_WINDOW_MS / 2 ||
			now - first.t > VELOCITY_WINDOW_MS * 2
		)
			return { x: 0, y: 0 };
		const span = Math.max(last.t - first.t, 16) / 1000;
		return {
			x: (last.x - first.x) / span / this.zoom,
			y: (last.y - first.y) / span / this.zoom,
		};
	}

	private throwTarget(
		drag: Drag,
		held: Held,
		velocity: { x: number; y: number },
	) {
		if (Math.hypot(velocity.x, velocity.y) < THROW_SPEED) return null;
		if (this.claimedBy(drag, held)) return null;
		const x = held.x + velocity.x * THROW_TIME;
		const y = held.y + velocity.y * THROW_TIME;
		for (const target of this.targets.values()) {
			if (target.id === drag.from) continue;
			if (!targetTakes(target.options, "drag", drag.itemId, [])) continue;
			const reach = this.stretchOf(target);
			if (
				x > target.left - reach &&
				x < target.left + target.width + reach &&
				y > target.top - reach &&
				y < target.top + target.height + reach
			)
				return target.id;
		}
		return null;
	}

	/** The target right under the item, other than the one it came from. */
	private claimedBy(drag: Drag, { x, y }: Held) {
		if (drag.mode === "pick") return null;
		if (drag.mode === "files") {
			for (const target of this.targets.values())
				if (targetReacts(target.options, "files") && isUnder(drag, target))
					return target;
			return null;
		}
		for (const target of this.targets.values())
			if (
				target.id !== drag.from &&
				targetReacts(target.options, drag.mode) &&
				x >= target.left &&
				x <= target.left + target.width &&
				y >= target.top &&
				y <= target.top + target.height
			)
				return target;
		return null;
	}

	/* ------------------------- keyboard and click-to-move -------------------- */

	/** Clicks land here before they reach items and targets. */
	click(event: MouseEvent<HTMLElement>) {
		if (this.swallowClick) {
			this.swallowClick = false;
			event.preventDefault();
			event.stopPropagation();
			return;
		}
		const { drag } = this;
		if (drag?.mode !== "pick") return;
		event.preventDefault();
		event.stopPropagation();
		const node = event.target as HTMLElement;
		const item = node.closest("[data-slot=magnetic-dropzone-item]");
		if (item && this.items.get(drag.itemId ?? "")?.el === item) {
			this.cancel();
			return;
		}
		const target = this.targetAt(node);
		if (!target || target.id === drag.from) this.cancel();
		else this.dropPicked(target);
	}

	/** Without a drag to follow, the target under the mouse is the one that reaches out. */
	hover(node: HTMLElement) {
		const { drag } = this;
		if (drag?.mode !== "pick") return;
		const target = this.targetAt(node);
		if (target && target.id !== drag.from && this.takesPicked(target))
			this.arm(target.id);
	}

	private targetAt(node: HTMLElement) {
		const el = node.closest("[data-slot=magnetic-dropzone-target]");
		for (const target of this.targets.values())
			if (target.el === el) return target;
		return null;
	}

	private takesPicked(target: TargetBody) {
		return targetTakes(target.options, "pick", this.drag?.itemId ?? null, []);
	}

	private dropPicked(target: TargetBody) {
		const { drag } = this;
		if (drag?.itemId == null) return;
		if (!this.takesPicked(target)) {
			this.say(
				`${target.options.label} doesn't take ${this.nameOf(drag.itemId)}.`,
			);
			return;
		}
		this.commit(drag.itemId, target.id, { x: 0, y: 0 }, drag.keyboard);
	}

	pick(id: string, keyboard: boolean) {
		const item = this.items.get(id);
		if (!item || this.options?.disabled || this.drag) return;
		this.measureRoot();
		this.measureTargets();
		this.measureHome(item);
		this.begin({
			mode: "pick",
			itemId: id,
			from: item.targetId,
			targetId: null,
			fileTypes: [],
			clientX: 0,
			clientY: 0,
			path: [],
			grabX: 0,
			grabY: 0,
			samples: [],
			keyboard,
		});
		this.pointing = !keyboard;
		document.addEventListener("click", this.onOutsideClick);
		document.addEventListener("pointerdown", this.onAnyPointerDown, true);
		document.addEventListener("keydown", this.onAnyKeyDown, true);
		this.options?.haptic("light");
		const choices = this.choices();
		if (choices.length === 0) {
			this.stop();
			this.say(`Nothing here takes ${item.label}.`);
			return;
		}
		if (!keyboard) {
			this.say(`Picked up ${item.label}. Choose where to put it.`);
			return;
		}
		const distance = (target: TargetBody) =>
			Math.hypot(
				target.left + target.width / 2 - item.homeX,
				target.top + target.height / 2 - item.homeY,
			);
		const nearest = choices.reduce((a, b) =>
			distance(b) < distance(a) ? b : a,
		);
		this.arm(nearest.id);
		this.say(
			`Picked up ${item.label}. Over ${nearest.options.label}, ${choices.indexOf(nearest) + 1} of ${choices.length}.`,
		);
	}

	/** Targets the picked item can go to, in document order. */
	private choices() {
		return [...this.targets.values()]
			.filter((t) => t.id !== this.drag?.from && this.takesPicked(t))
			.sort((a, b) =>
				a.el.compareDocumentPosition(b.el) & Node.DOCUMENT_POSITION_FOLLOWING
					? -1
					: 1,
			);
	}

	key(id: string, event: KeyboardEvent<HTMLElement>) {
		if (event.target !== event.currentTarget) return;
		if (event.altKey || event.ctrlKey || event.metaKey) return;
		const confirm = event.key === " " || event.key === "Enter";
		const { drag } = this;
		if (drag?.mode !== "pick") {
			if (!confirm || drag) return;
			event.preventDefault();
			if (!event.repeat) this.pick(id, true);
			return;
		}
		if (drag.itemId !== id) return;
		if (confirm) {
			event.preventDefault();
			if (event.repeat) return;
			const target = this.targets.get(drag.targetId ?? "");
			if (target) this.dropPicked(target);
			else this.cancel();
			return;
		}
		if (event.key === "Escape") {
			event.preventDefault();
			event.stopPropagation();
			this.cancel();
			return;
		}
		const rtl = getComputedStyle(event.currentTarget).direction === "rtl";
		const next = rtl ? "ArrowLeft" : "ArrowRight";
		const previous = rtl ? "ArrowRight" : "ArrowLeft";
		let delta = 0;
		if (event.key === next || event.key === "ArrowDown") delta = 1;
		if (event.key === previous || event.key === "ArrowUp") delta = -1;
		if (delta === 0) return;
		event.preventDefault();
		const choices = this.choices();
		if (choices.length === 0) return;
		const current = choices.findIndex((t) => t.id === drag.targetId);
		const index =
			current === -1
				? delta > 0
					? 0
					: choices.length - 1
				: (current + delta + choices.length) % choices.length;
		const target = choices[index];
		this.arm(target.id);
		target.el.scrollIntoView({ block: "nearest", inline: "nearest" });
		this.say(
			`Over ${target.options.label}, ${index + 1} of ${choices.length}.`,
		);
	}

	/**
	 * Focus moved on to something else: put the item back. A press doesn't
	 * count, since that is how a target gets chosen, and it can move focus to
	 * any focusable element around it.
	 */
	blur(id: string, next: EventTarget | null) {
		if (!next || this.pointing) return;
		if (this.drag?.mode === "pick" && this.drag.itemId === id) this.cancel();
	}

	private readonly onAnyPointerDown = () => {
		this.pointing = true;
	};

	private readonly onAnyKeyDown = () => {
		this.pointing = false;
	};

	private readonly onOutsideClick = (event: globalThis.MouseEvent) => {
		if (this.drag?.mode !== "pick") return;
		if (!this.root?.contains(event.target as Node)) this.cancel();
	};

	/* --------------------------------- files --------------------------------- */

	private takesFiles() {
		for (const { options } of this.targets.values())
			if (options.onFiles && !options.disabled) return true;
		return false;
	}

	private static listenForFiles() {
		window.addEventListener("dragenter", MagneticField.onFileDrag);
		window.addEventListener("dragover", MagneticField.onFileDrag);
		window.addEventListener("dragleave", MagneticField.onFileLeave);
		window.addEventListener("drop", MagneticField.onFileDrop);
	}

	private static unlistenForFiles() {
		window.removeEventListener("dragenter", MagneticField.onFileDrag);
		window.removeEventListener("dragover", MagneticField.onFileDrag);
		window.removeEventListener("dragleave", MagneticField.onFileLeave);
		window.removeEventListener("drop", MagneticField.onFileDrop);
		clearTimeout(MagneticField.fileTimer);
	}

	private static readonly onFileDrag = (event: globalThis.DragEvent) => {
		if (!event.dataTransfer || !MagneticField.followFiles(event)) return;
		const holder = MagneticField.fileHolder();
		if (!holder && isOverNativeTarget(event)) return;
		// Near misses must not make the browser open the file.
		event.preventDefault();
		event.dataTransfer.dropEffect = holder ? "copy" : "none";
	};

	private static readonly onFileLeave = (event: globalThis.DragEvent) => {
		if (event.relatedTarget) return;
		const { clientX: x, clientY: y } = event;
		if (x <= 0 || y <= 0 || x >= innerWidth || y >= innerHeight)
			MagneticField.endFiles();
	};

	private static readonly onFileDrop = (event: globalThis.DragEvent) => {
		if (!MagneticField.followFiles(event)) return;
		const holder = MagneticField.fileHolder();
		const targetId = holder?.drag?.targetId;
		if (holder || !isOverNativeTarget(event)) event.preventDefault();
		const files = Array.from(event.dataTransfer?.files ?? []);
		MagneticField.endFiles();
		if (holder && targetId != null) holder.receive(targetId, files);
	};

	/** Moves the file drag along in every field. False when it isn't theirs to handle. */
	private static followFiles(event: globalThis.DragEvent) {
		if (!event.dataTransfer?.types.includes("Files")) return false;
		// Something else on the page has already taken this one.
		if (event.defaultPrevented) {
			MagneticField.endFiles();
			return false;
		}
		const fields = [...MagneticField.fields].filter((f) => f.takesFiles());
		if (fields.length === 0) return false;
		for (const field of fields) field.bidForFiles(event, event.dataTransfer);
		MagneticField.awardFiles();
		clearTimeout(MagneticField.fileTimer);
		MagneticField.fileTimer = setTimeout(
			MagneticField.endFiles,
			FILE_DRAG_TIMEOUT_MS,
		);
		return true;
	}

	private bidForFiles(event: globalThis.DragEvent, data: DataTransfer) {
		this.measureRoot();
		this.measureTargets();
		if (!this.drag)
			this.begin({
				mode: "files",
				itemId: null,
				from: null,
				targetId: null,
				fileTypes: Array.from(data.items, (item) => item.type),
				clientX: event.clientX,
				clientY: event.clientY,
				path: [],
				grabX: 0,
				grabY: 0,
				samples: [],
				keyboard: false,
			});
		const { drag } = this;
		if (drag?.mode !== "files") return;
		drag.clientX = event.clientX;
		drag.clientY = event.clientY;
		drag.path = event.composedPath();
		const held = this.held(drag);
		if (held) this.aim(drag, held);
	}

	/**
	 * Lets one field at most take hold of the files: the one with the target
	 * right under the pointer, or else the one with the nearest target.
	 */
	private static awardFiles() {
		const fields = [...MagneticField.fields].filter((f) => f.bid);
		let winner: MagneticField | null = null;
		let best = Number.POSITIVE_INFINITY;
		for (const field of fields) {
			const { bid } = field;
			if (!bid || bid.targetId === null || bid.score >= best) continue;
			// With one dropzone inside another, the inner target comes first.
			const beaten = fields.some(
				({ bid: other }) =>
					other?.over &&
					other !== bid &&
					(!bid.over || bid.over.contains(other.over)),
			);
			if (beaten) continue;
			best = bid.score;
			winner = field;
		}
		for (const field of fields)
			field.arm(field === winner ? (field.bid?.targetId ?? null) : null);
	}

	private static fileHolder() {
		for (const field of MagneticField.fields)
			if (field.drag?.mode === "files" && field.drag.targetId !== null)
				return field;
		return null;
	}

	private static readonly endFiles = () => {
		clearTimeout(MagneticField.fileTimer);
		for (const field of MagneticField.fields)
			if (field.drag?.mode === "files") field.stop();
	};

	/** Hands files to a target, from a drop or from its file picker. */
	receive(id: string, files: File[]) {
		const target = this.targets.get(id);
		if (!target?.options.onFiles || files.length === 0) return;
		const { accept, multiple, label, onFiles } = target.options;
		const matching = files.filter((f) => matchesAccept(accept, f.type, f.name));
		const taken = multiple ? matching : matching.slice(0, 1);
		if (taken.length === 0) {
			this.say(`${label} doesn't take this type of file.`);
			return;
		}
		this.gulp(target);
		this.say(
			`Added ${taken.length === 1 ? taken[0].name : `${taken.length} files`} to ${label}.`,
		);
		onFiles(taken);
	}

	/* ---------------------------------- drag --------------------------------- */

	private begin(drag: Drag) {
		this.drag = drag;
		for (const target of this.targets.values()) {
			target.dirX = 0;
			target.dirY = 0;
		}
		const item = this.items.get(drag.itemId ?? "");
		if (item) item.moving = true;
		this.emit();
		this.wake();
	}

	private arm(targetId: string | null) {
		const { drag } = this;
		if (!drag || drag.targetId === targetId) return;
		drag.targetId = targetId;
		if (targetId !== null) this.options?.haptic("selection");
		this.emit();
		this.wake();
	}

	private unlistenPick() {
		document.removeEventListener("click", this.onOutsideClick);
		document.removeEventListener("pointerdown", this.onAnyPointerDown, true);
		document.removeEventListener("keydown", this.onAnyKeyDown, true);
	}

	private stop() {
		this.unlistenPick();
		this.drag = null;
		this.bid = null;
		this.emit();
		this.wake();
	}

	cancel() {
		const { drag } = this;
		if (!drag) return;
		if (drag.itemId !== null) {
			this.sendHome(drag.itemId, { x: 0, y: 0 });
			this.say(`Cancelled. ${this.nameOf(drag.itemId)} went back.`);
		}
		this.stop();
	}

	private sendHome(id: string, velocity: { x: number; y: number }) {
		const item = this.items.get(id);
		if (!item) return;
		if (this.options?.reducedMotion) {
			reset(item.x);
			reset(item.y);
			return;
		}
		item.x.v = velocity.x;
		item.y.v = velocity.y;
	}

	private commit(
		itemId: string,
		targetId: string,
		velocity: { x: number; y: number },
		keyboard: boolean,
	) {
		const item = this.items.get(itemId);
		const target = this.targets.get(targetId);
		if (!item || !target) return;

		const centres = new Map<string, { x: number; y: number }>();
		for (const other of this.items.values()) {
			const { left, top, width, height } = other.el.getBoundingClientRect();
			centres.set(other.id, this.toRoot(left + width / 2, top + height / 2));
		}
		// The frame loop may not have drawn the last pointer move yet.
		const held = this.drag?.mode === "drag" ? this.held(this.drag) : null;
		if (held) centres.set(itemId, { x: held.x, y: held.y });

		const ghost = item.el.cloneNode(true) as HTMLElement;
		ghost.style.width = `${item.el.offsetWidth}px`;
		this.pending = { itemId, targetId, centres, velocity, ghost, keyboard };
		const from = item.targetId;
		this.stop();
		this.say(`Dropped ${item.label} in ${target.options.label}.`);
		this.options?.onItemDrop?.({ itemId, targetId, from });
	}

	/**
	 * Runs on the first frame after a drop, once React has rendered the result
	 * and before it is painted. Everything that changed place starts where it
	 * was and springs to where it is now.
	 */
	private resolve({
		itemId,
		targetId,
		centres,
		velocity,
		ghost,
		keyboard,
	}: PendingDrop) {
		const reduced = this.options?.reducedMotion ?? false;
		const target = this.targets.get(targetId);
		const item = this.items.get(itemId);
		const moved = item?.targetId === targetId;

		for (const other of this.items.values()) {
			const before = centres.get(other.id);
			if (!before || (other === item && !moved)) continue;
			this.measureHome(other);
			const dx = before.x - other.homeX;
			const dy = before.y - other.homeY;
			if (Math.hypot(dx, dy) < 0.5 && other !== item) continue;
			if (reduced) {
				reset(other.x);
				reset(other.y);
				if (other === item) fadeIn(other.el);
			} else {
				other.x.x = dx;
				other.y.x = dy;
				if (other === item) {
					other.x.v = velocity.x;
					other.y.v = velocity.y;
					other.scale.x = LIFT_SCALE;
					other.landing = true;
				}
			}
			other.moving = true;
		}

		if (!moved) {
			// The app used the item up, or kept it where it was. Either way the
			// drop was taken, so a copy goes in instead of the item flying back.
			const start = centres.get(itemId);
			if (start && target && !reduced) this.absorb(ghost, start, target);
			else if (target) this.gulp(target);
			if (item) {
				reset(item.x);
				reset(item.y);
				reset(item.scale, 1);
				item.moving = true;
				fadeIn(item.el);
			}
		}

		if (keyboard) {
			const next = item ?? this.items.values().next().value;
			next?.el.focus({ preventScroll: true });
		}
	}

	private absorb(
		ghost: HTMLElement,
		start: { x: number; y: number },
		target: TargetBody,
	) {
		const { root } = this;
		if (!root) return;
		ghost.removeAttribute("id");
		ghost.removeAttribute("tabindex");
		ghost.setAttribute("aria-hidden", "true");
		ghost.setAttribute("inert", "");
		ghost.dataset.slot = "magnetic-dropzone-ghost";
		Object.assign(ghost.style, {
			position: "absolute",
			left: "0",
			top: "0",
			margin: "0",
			zIndex: "20",
			pointerEvents: "none",
			transform: "none",
		});
		root.appendChild(ghost);
		const x = start.x - ghost.offsetWidth / 2;
		const y = start.y - ghost.offsetHeight / 2;
		const dx = target.left + target.width / 2 - start.x;
		const dy = target.top + target.height / 2 - start.y;
		const animation = ghost.animate(
			[
				{ transform: `translate(${x}px, ${y}px) scale(${LIFT_SCALE})` },
				{ opacity: 1, offset: 0.45 },
				{
					transform: `translate(${x + dx}px, ${y + dy}px) scale(0.4)`,
					opacity: 0,
				},
			],
			{ duration: 260, easing: "cubic-bezier(0.3, 0.7, 0.2, 1)" },
		);
		const done = () => ghost.remove();
		animation.finished.then(done, done);
		this.gulp(target);
	}

	private gulp(target: TargetBody) {
		this.options?.haptic("soft");
		if (this.options?.reducedMotion) return;
		target.swell.v += GULP;
		this.wake();
	}

	private emit() {
		const { drag } = this;
		this.options?.onSnapshot(
			drag
				? {
						mode: drag.mode,
						itemId: drag.itemId,
						from: drag.from,
						targetId: drag.targetId,
						fileTypes: drag.fileTypes,
					}
				: IDLE,
		);
	}

	private say(message: string) {
		this.options?.announce(message);
	}

	private nameOf(id: string) {
		return this.items.get(id)?.label ?? id;
	}

	private stretchOf(target: TargetBody) {
		return Math.max(
			target.options.stretch ?? this.options?.stretch ?? DEFAULT_STRETCH,
			0,
		);
	}

	/* ------------------------------ measurement ------------------------------ */

	private measureRoot() {
		if (!this.root) return;
		const rect = this.root.getBoundingClientRect();
		this.rootLeft = rect.left;
		this.rootTop = rect.top;
		this.zoom = rect.width / this.root.offsetWidth || 1;
	}

	private toRoot(clientX: number, clientY: number) {
		return {
			x: (clientX - this.rootLeft) / this.zoom,
			y: (clientY - this.rootTop) / this.zoom,
		};
	}

	/** Targets are never transformed themselves (only what's inside), so their box is always their resting box. */
	private measureTargets() {
		for (const target of this.targets.values()) {
			const rect = target.el.getBoundingClientRect();
			const { x, y } = this.toRoot(rect.left, rect.top);
			target.left = x;
			target.top = y;
			target.width = rect.width / this.zoom;
			target.height = rect.height / this.zoom;
			const key = `${target.width.toFixed(1)} ${target.height.toFixed(1)}`;
			if (key === target.outlineKey) continue;
			target.outlineKey = key;
			const style = getComputedStyle(target.surface);
			target.outline = outlineOf(
				target.width,
				target.height,
				Number.parseFloat(style.borderTopLeftRadius) || 0,
				(Number.parseFloat(style.borderTopWidth) || 0) / 2,
			);
		}
	}

	/** An item's resting centre: where it is on screen minus what this loop added. */
	private measureHome(item: ItemBody) {
		const rect = item.el.getBoundingClientRect();
		const { x, y } = this.toRoot(
			rect.left + rect.width / 2,
			rect.top + rect.height / 2,
		);
		const parent = this.targets.get(item.targetId ?? "");
		const applied = appliedOffset(item.el);
		item.homeX = x - applied.x - (parent?.contentX ?? 0);
		item.homeY = y - applied.y - (parent?.contentY ?? 0);
	}

	private held(drag: Drag): Held | null {
		const item = this.items.get(drag.itemId ?? "");
		if (drag.mode === "files") {
			const { x, y } = this.toRoot(drag.clientX, drag.clientY);
			return { x, y, halfW: FILE_HALF, halfH: FILE_HALF };
		}
		if (!item) return null;
		const size = {
			halfW: item.el.offsetWidth / 2,
			halfH: item.el.offsetHeight / 2,
		};
		if (drag.mode === "pick") return { x: item.homeX, y: item.homeY, ...size };
		const { x, y } = this.toRoot(drag.clientX, drag.clientY);
		return { x: x + drag.grabX, y: y + drag.grabY, ...size };
	}

	/* ------------------------------- the pull -------------------------------- */

	/**
	 * Sets where every target wants to reach, and which one has hold of the item.
	 * For files it only places a bid, since other fields may want them too.
	 */
	private aim(drag: Drag, held: Held) {
		const range = Math.max(this.options?.range ?? DEFAULT_RANGE, 1);
		let best: TargetBody | null = null;
		let bestScore = Number.POSITIVE_INFINITY;
		const over = this.claimedBy(drag, held);

		for (const target of this.targets.values()) {
			const { goal, options } = target;
			goal.pullX = goal.pullY = goal.leanX = goal.leanY = 0;
			target.gap = Number.POSITIVE_INFINITY;
			if (!targetReacts(options, drag.mode) || target.outline.length === 0)
				continue;
			const x = held.x - target.left;
			const y = held.y - target.top;
			const inside = x > 0 && y > 0 && x < target.width && y < target.height;
			// Something covers it, like a dialog.
			if (drag.mode === "files" && inside && !isUnder(drag, target)) continue;

			const takes = targetTakes(
				options,
				drag.mode,
				drag.itemId,
				drag.fileTypes,
			);
			const isSource = target.id === drag.from;

			// The point of the outline nearest the item's box. Along a flat edge
			// many are equally near, so the one closest to its centre wins.
			let gap = Number.POSITIVE_INFINITY;
			let nearest = Number.POSITIVE_INFINITY;
			let anchor = target.outline[0];
			for (const point of target.outline) {
				const dx = Math.abs(point.x - x);
				const dy = Math.abs(point.y - y);
				const distance = Math.hypot(
					Math.max(dx - held.halfW, 0),
					Math.max(dy - held.halfH, 0),
				);
				const score = distance + Math.hypot(dx, dy) * 0.001;
				if (score < nearest) {
					nearest = score;
					gap = distance;
					anchor = point;
				}
			}
			if (inside) gap = 0;
			target.gap = gap;

			if (gap > 0.5) {
				const toX = clamp(anchor.x, x - held.halfW, x + held.halfW) - anchor.x;
				const toY = clamp(anchor.y, y - held.halfH, y + held.halfH) - anchor.y;
				const length = Math.hypot(toX, toY) || 1;
				target.dirX = toX / length;
				target.dirY = toY / length;
			}

			// The bulge is about as wide as the side of the item it faces.
			const facing =
				Math.abs(target.dirX) * held.halfH + Math.abs(target.dirY) * held.halfW;
			target.spread = clamp(
				12 + facing * 0.6,
				14,
				(target.width + target.height) * 0.16,
			);

			const pulled = Math.abs(target.pullX.x) + Math.abs(target.pullY.x) > 0.5;
			const follow = pulled ? 0.3 : 1;
			target.anchorX += (anchor.x - target.anchorX) * follow;
			target.anchorY += (anchor.y - target.anchorY) * follow;

			const max = this.stretchOf(target);
			const strength = max / DEFAULT_STRETCH;
			const near = clamp(1 - gap / range, 0, 1);
			const centreX = x - target.width / 2;
			const centreY = y - target.height / 2;
			const length = Math.hypot(centreX, centreY) || 1;

			if (!takes) {
				if (isSource) continue;
				const back = -max * REPEL * near * near;
				goal.pullX = target.dirX * back;
				goal.pullY = target.dirY * back;
				goal.leanX = goal.pullX * 0.5;
				goal.leanY = goal.pullY * 0.5;
				continue;
			}

			// Right over another target, the item is that target's to take or refuse.
			if (over && over !== target) continue;

			let reach: number;
			if (drag.mode === "pick") {
				// Nothing is moving towards it: only the chosen target reaches out.
				if (drag.targetId !== target.id) continue;
				reach = max;
				goal.leanX = (centreX / length) * 4 * strength;
				goal.leanY = (centreY / length) * 4 * strength;
			} else {
				// Reach grows as the item nears. Once the edge touches the item it
				// stays on it, all the way in (and on the way back out).
				const far = clamp((range - gap) / Math.max(range - max, 1), 0, 1);
				reach = gap <= max ? gap : max * far * far;
				const lean = Math.min(5 * near * strength, length * 0.2);
				goal.leanX = (centreX / length) * lean;
				goal.leanY = (centreY / length) * lean;
			}
			goal.pullX = target.dirX * reach;
			goal.pullY = target.dirY * reach;

			if (drag.mode === "pick" || isSource) continue;
			const holding = drag.targetId === target.id;
			if (gap > max + (holding ? RELEASE_SLACK : 0)) continue;
			const outX = Math.max(Math.abs(centreX) - target.width / 2, 0);
			const outY = Math.max(Math.abs(centreY) - target.height / 2, 0);
			const score = Math.hypot(outX, outY) - (holding ? 6 : 0);
			if (score < bestScore) {
				bestScore = score;
				best = target;
			}
		}

		if (drag.mode === "drag") this.arm(best?.id ?? null);
		if (drag.mode === "files")
			this.bid = {
				targetId: best?.id ?? null,
				score: bestScore * this.zoom,
				over: over?.el ?? null,
			};
	}

	private wake() {
		if (this.frame || !this.root) return;
		this.lastFrame = performance.now();
		this.frame = requestAnimationFrame(this.tick);
	}

	private readonly tick = () => {
		this.frame = 0;
		if (!this.root) return;
		const now = performance.now();
		const elapsed = clamp((now - this.lastFrame) / 1000, 0.001, 0.05);
		this.lastFrame = now;
		const reduced = this.options?.reducedMotion ?? false;

		// Read everything first, then write.
		this.measureRoot();
		this.measureTargets();
		if (this.pending) {
			const { pending } = this;
			this.pending = null;
			this.resolve(pending);
		}
		for (const item of this.items.values())
			if (item.moving) this.measureHome(item);

		const { drag } = this;
		const held = drag && this.held(drag);
		if (drag && held) this.aim(drag, held);
		if (drag?.mode === "files") MagneticField.awardFiles();

		let busy = drag !== null;
		const steps = Math.ceil(elapsed / 0.004);
		const dt = elapsed / steps;

		const homes = new Set<string | null>();
		for (const item of this.items.values())
			if (item.moving) homes.add(item.targetId);

		for (const target of this.targets.values()) {
			const { goal, pullX, pullY, leanX, leanY, swell } = target;
			if (!drag || reduced)
				goal.pullX = goal.pullY = goal.leanX = goal.leanY = 0;
			const engaged = drag !== null && (goal.pullX !== 0 || goal.pullY !== 0);
			const config = engaged || target.gap === 0 ? FOLLOW : RECOIL;
			// Swells a little once the item is inside its edge.
			const full =
				!reduced && drag?.targetId === target.id && target.gap < 1 ? 3 : 0;
			if (reduced) {
				for (const s of [pullX, pullY, leanX, leanY, swell]) reset(s);
			} else {
				for (let i = 0; i < steps; i++) {
					step(pullX, goal.pullX, config, dt);
					step(pullY, goal.pullY, config, dt);
					step(leanX, goal.leanX, config, dt);
					step(leanY, goal.leanY, config, dt);
					step(swell, full, SWELL, dt);
				}
			}
			if (!drag) target.gap = Number.POSITIVE_INFINITY;
			const still =
				isAtRest(pullX, goal.pullX) &&
				isAtRest(pullY, goal.pullY) &&
				isAtRest(leanX, goal.leanX) &&
				isAtRest(leanY, goal.leanY) &&
				isAtRest(swell, full);
			if (!still) busy = true;
			const flat =
				still &&
				full === 0 &&
				goal.pullX === 0 &&
				goal.pullY === 0 &&
				goal.leanX === 0 &&
				goal.leanY === 0;
			this.drawTarget(target, flat, homes.has(target.id));
		}

		for (const item of this.items.values()) {
			if (!item.moving) continue;
			const isHeld = drag?.itemId === item.id;
			const dragged = isHeld && drag.mode === "drag";
			const parent = this.targets.get(item.targetId ?? "");
			if (dragged && held) {
				item.x.x = held.x - item.homeX - (parent?.contentX ?? 0);
				item.y.x = held.y - item.homeY - (parent?.contentY ?? 0);
			}
			const scale = isHeld && !reduced ? LIFT_SCALE : 1;
			if (reduced) reset(item.scale, 1);
			for (let i = 0; i < steps; i++) {
				if (!dragged) {
					step(item.x, 0, SETTLE, dt);
					step(item.y, 0, SETTLE, dt);
				}
				step(item.scale, scale, LIFT, dt);
			}
			if (item.landing && Math.hypot(item.x.x, item.y.x) < 8) {
				item.landing = false;
				if (parent) this.gulp(parent);
			}
			const settled =
				!isHeld &&
				isAtRest(item.x) &&
				isAtRest(item.y) &&
				Math.abs(item.scale.x - 1) < 0.001;
			if (settled) {
				item.moving = false;
				reset(item.x);
				reset(item.y);
				reset(item.scale, 1);
				item.el.style.transform = "";
				item.el.style.zIndex = "";
				// Its target was drawn above the others for this; one more frame
				// puts it back.
				busy = true;
				continue;
			}
			busy = true;
			item.el.style.transform = `translate(${item.x.x.toFixed(2)}px, ${item.y.x.toFixed(2)}px) scale(${item.scale.x.toFixed(4)})`;
			item.el.style.zIndex = isHeld || item.landing ? "20" : "10";
		}

		if (busy) this.frame ||= requestAnimationFrame(this.tick);
	};

	private drawTarget(target: TargetBody, flat: boolean, raised: boolean) {
		target.el.style.zIndex = raised ? "1" : "";
		if (flat) {
			if (!target.live) return;
			target.live = false;
			delete target.el.dataset.live;
			target.contentX = 0;
			target.contentY = 0;
			target.content.style.transform = "";
			for (const s of [
				target.pullX,
				target.pullY,
				target.leanX,
				target.leanY,
				target.swell,
			])
				reset(s);
			return;
		}
		const { outline, anchorX, anchorY, spread } = target;
		const pullX = target.pullX.x;
		const pullY = target.pullY.x;
		const leanX = target.leanX.x;
		const leanY = target.leanY.x;
		const swell = target.swell.x;
		const falloff = 1 / (2 * spread * spread);
		const xs: number[] = [];
		const ys: number[] = [];
		for (const { x, y, nx, ny } of outline) {
			const dx = x - anchorX;
			const dy = y - anchorY;
			const weight = Math.exp(-(dx * dx + dy * dy) * falloff);
			xs.push(x + leanX + (pullX - leanX) * weight + nx * swell);
			ys.push(y + leanY + (pullY - leanY) * weight + ny * swell);
		}
		target.path.setAttribute("d", smoothPath(xs, ys));
		// The content goes along, but less than the edge does.
		target.contentX = leanX * 0.8 + pullX * 0.12;
		target.contentY = leanY * 0.8 + pullY * 0.12;
		target.content.style.transform = `translate(${target.contentX.toFixed(2)}px, ${target.contentY.toFixed(2)}px)`;
		if (!target.live) {
			target.live = true;
			target.el.dataset.live = "";
		}
	}
}

function elementOf(node: EventTarget | null | undefined) {
	if (node instanceof Element) return node;
	return node instanceof Node ? node.parentElement : null;
}

const isUnder = (drag: Drag, target: TargetBody) =>
	drag.path.includes(target.el);

/** Whether the browser itself puts files dropped here to use. */
function isOverNativeTarget(event: globalThis.DragEvent) {
	return Boolean(
		elementOf(event.composedPath()[0])?.matches(NATIVE_FILE_TARGET),
	);
}

/** Whether an event comes from a control inside an item, which keeps its own gestures. */
function isFromControl(target: EventTarget, item: HTMLElement) {
	const control = elementOf(target)?.closest(INTERACTIVE);
	return Boolean(control && item.contains(control));
}

/** The translation in an element's inline transform. */
function appliedOffset(el: HTMLElement) {
	const match = /translate\((-?[\d.]+)px, (-?[\d.]+)px\)/.exec(
		el.style.transform,
	);
	return match ? { x: Number(match[1]), y: Number(match[2]) } : { x: 0, y: 0 };
}

function fadeIn(el: HTMLElement) {
	el.animate([{ opacity: 0 }, { opacity: 1 }], {
		duration: 180,
		easing: "ease-out",
	});
}

/* -------------------------------------------------------------------------- */
/*                                 Components                                 */
/* -------------------------------------------------------------------------- */

interface DropzoneContextValue {
	field: MagneticField;
	snapshot: Snapshot;
	disabled: boolean;
	instructionsId: string;
}

const DropzoneContext = createContext<DropzoneContextValue | null>(null);
const TargetContext = createContext<{ id: string; browse: () => void } | null>(
	null,
);

function useDropzone(part: string) {
	const context = use(DropzoneContext);
	if (!context)
		throw new Error(`${part} must be used inside <MagneticDropzone>.`);
	return context;
}

export function MagneticDropzone({
	onItemDrop,
	range = DEFAULT_RANGE,
	stretch = DEFAULT_STRETCH,
	disabled = false,
	haptics = true,
	className,
	children,
	onClickCapture,
	onPointerOver,
	...props
}: MagneticDropzoneProps) {
	const rootRef = useRef<HTMLDivElement>(null);
	const [field] = useState(() => new MagneticField());
	const [snapshot, setSnapshot] = useState(IDLE);
	const [announcement, setAnnouncement] = useState({ text: "", turn: 0 });
	const instructionsId = useId();
	const systemReduced = useReducedMotion();
	const configReduced = useReducedMotionConfig();
	const reducedMotion = Boolean(systemReduced || configReduced);
	const { trigger: haptic } = useWebHaptics();

	useLayoutEffect(() => {
		field.configure({
			range,
			stretch,
			disabled,
			reducedMotion,
			onItemDrop,
			onSnapshot: setSnapshot,
			announce: (text) =>
				setAnnouncement(({ turn }) => ({ text, turn: turn + 1 })),
			haptic: (kind) => {
				if (haptics) void haptic(kind);
			},
		});
	});

	useLayoutEffect(() => {
		if (rootRef.current) return field.attach(rootRef.current);
	}, [field]);

	const context = useMemo(
		() => ({ field, snapshot, disabled, instructionsId }),
		[field, snapshot, disabled, instructionsId],
	);

	return (
		<DropzoneContext value={context}>
			<div
				ref={rootRef}
				data-slot="magnetic-dropzone"
				data-mode={snapshot.mode}
				onClickCapture={(event) => {
					onClickCapture?.(event);
					field.click(event);
				}}
				onPointerOver={(event) => {
					onPointerOver?.(event);
					field.hover(event.target as HTMLElement);
				}}
				className={cn("relative isolate", className)}
				{...props}
			>
				{children}
				<span id={instructionsId} hidden>
					Press Space or Enter to pick up, arrow keys to choose where it goes,
					Space or Enter to drop, Escape to cancel.
				</span>
				<span role="status" aria-live="polite" className="sr-only">
					{/* A new key makes screen readers read a repeated message again. */}
					<span key={announcement.turn}>{announcement.text}</span>
				</span>
			</div>
		</DropzoneContext>
	);
}

export function MagneticDropzoneItem({
	id,
	label,
	disabled: disabledProp = false,
	className,
	children,
	onPointerDown,
	onKeyDown,
	onClick,
	onBlur,
	onContextMenu,
	onDragStart,
	...props
}: MagneticDropzoneItemProps) {
	const {
		field,
		snapshot,
		disabled: rootDisabled,
		instructionsId,
	} = useDropzone("MagneticDropzoneItem");
	const targetId = use(TargetContext)?.id ?? null;
	const ref = useRef<HTMLDivElement>(null);
	const labelRef = useRef(label);
	const disabled = disabledProp || rootDisabled;
	const lifted = snapshot.itemId === id;

	useLayoutEffect(() => {
		if (ref.current)
			return field.addItem(id, ref.current, labelRef.current, targetId);
	}, [field, id, targetId]);

	useLayoutEffect(() => {
		labelRef.current = label;
		field.setItemLabel(id, label);
	}, [field, id, label]);

	return (
		<div
			ref={ref}
			role="button"
			tabIndex={disabled ? -1 : 0}
			aria-label={label}
			aria-roledescription="draggable item"
			aria-describedby={disabled ? undefined : instructionsId}
			aria-pressed={lifted}
			aria-disabled={disabled || undefined}
			data-slot="magnetic-dropzone-item"
			data-lifted={lifted || undefined}
			onPointerDown={(event) => {
				onPointerDown?.(event);
				if (!event.defaultPrevented && !disabled) field.pointerDown(id, event);
			}}
			onKeyDown={(event) => {
				onKeyDown?.(event);
				if (!event.defaultPrevented && !disabled) field.key(id, event);
			}}
			onClick={(event) => {
				onClick?.(event);
				if (isFromControl(event.target, event.currentTarget)) return;
				if (!event.defaultPrevented && !disabled) field.pick(id, false);
			}}
			onBlur={(event) => {
				onBlur?.(event);
				field.blur(id, event.relatedTarget);
			}}
			onDragStart={(event) => {
				onDragStart?.(event);
				// The browser's own drag of an image inside would end this one.
				if (!isFromControl(event.target, event.currentTarget))
					event.preventDefault();
			}}
			onContextMenu={(event) => {
				onContextMenu?.(event);
				// A long press on touch would open the menu over the drag.
				if (lifted) event.preventDefault();
			}}
			className={cn(
				"relative cursor-grab touch-manipulation select-none rounded-lg border bg-card text-card-foreground shadow-xs outline-none [-webkit-touch-callout:none]",
				"transition-[box-shadow,border-color] duration-150 ease-out",
				"data-lifted:cursor-grabbing data-lifted:border-foreground/20 data-lifted:shadow-[0_10px_24px_-8px_rgb(0_0_0/0.3),0_2px_6px_-2px_rgb(0_0_0/0.14)] dark:data-lifted:shadow-[0_12px_28px_-8px_rgb(0_0_0/0.8),0_2px_6px_-2px_rgb(0_0_0/0.5)]",
				"focus-visible:outline-2 focus-visible:outline-ring focus-visible:outline-solid focus-visible:outline-offset-2",
				"aria-disabled:cursor-not-allowed aria-disabled:opacity-50",
				className,
			)}
			{...props}
		>
			{children}
		</div>
	);
}

export function MagneticDropzoneTarget({
	id,
	label,
	accepts,
	onFiles,
	accept,
	multiple = false,
	stretch,
	disabled = false,
	className,
	children,
	...props
}: MagneticDropzoneTargetProps) {
	const { field, snapshot } = useDropzone("MagneticDropzoneTarget");
	const ref = useRef<HTMLDivElement>(null);
	const surfaceRef = useRef<HTMLSpanElement>(null);
	const contentRef = useRef<HTMLDivElement>(null);
	const pathRef = useRef<SVGPathElement>(null);
	const inputRef = useRef<HTMLInputElement>(null);

	const options: TargetOptions = {
		label,
		accepts,
		onFiles,
		accept,
		multiple,
		stretch,
		disabled,
	};
	const optionsRef = useRef(options);

	useLayoutEffect(() => {
		optionsRef.current = options;
		field.setTargetOptions(id, options);
	});

	useLayoutEffect(() => {
		const el = ref.current;
		const surface = surfaceRef.current;
		const content = contentRef.current;
		const path = pathRef.current;
		if (el && surface && content && path)
			return field.addTarget(
				id,
				el,
				surface,
				content,
				path,
				optionsRef.current,
			);
	}, [field, id]);

	const { mode, itemId, from, targetId, fileTypes } = snapshot;
	let state: MagneticTargetState = "idle";
	if (targetReacts(options, mode) && from !== id) {
		if (targetId === id) state = "armed";
		else
			state = targetTakes(options, mode, itemId, fileTypes)
				? "ready"
				: "rejected";
	}

	const context = useMemo(
		() => ({ id, browse: () => inputRef.current?.click() }),
		[id],
	);

	return (
		<TargetContext value={context}>
			<div
				ref={ref}
				role="group"
				aria-label={label}
				aria-disabled={disabled || undefined}
				data-slot="magnetic-dropzone-target"
				data-state={state}
				className={cn(
					"group/target relative isolate rounded-2xl p-3",
					"[--dropzone-accent:var(--foreground)] [--dropzone-border:var(--border)] [--dropzone-fill:var(--muted)]",
					"aria-disabled:opacity-50",
					className,
				)}
				{...props}
			>
				{/* At rest the outline is plain CSS. While a target bends, the path below takes over. */}
				<span
					ref={surfaceRef}
					aria-hidden
					data-slot="magnetic-dropzone-surface"
					className={cn(
						"pointer-events-none absolute inset-0 -z-10 rounded-[inherit] border border-[var(--dropzone-stroke)] bg-[var(--dropzone-paint)] transition-[background-color,border-color] duration-150 group-data-live/target:invisible",
						STATE_COLORS,
					)}
				/>
				<svg
					aria-hidden
					className={cn(
						"pointer-events-none invisible absolute inset-0 -z-10 size-full overflow-visible group-data-live/target:visible",
						STATE_COLORS,
					)}
				>
					<path
						ref={pathRef}
						className="fill-[var(--dropzone-paint)] stroke-[var(--dropzone-stroke)] transition-[fill,stroke] duration-150"
					/>
				</svg>
				<div
					ref={contentRef}
					data-slot="magnetic-dropzone-content"
					className="h-full transition-opacity duration-150 group-data-[state=rejected]/target:opacity-50"
				>
					{children}
				</div>
				{onFiles && (
					<input
						ref={inputRef}
						type="file"
						hidden
						tabIndex={-1}
						accept={accept}
						multiple={multiple}
						disabled={disabled}
						onChange={(event) => {
							field.receive(id, Array.from(event.currentTarget.files ?? []));
							// Picking the same file again should count as a change.
							event.currentTarget.value = "";
						}}
					/>
				)}
			</div>
		</TargetContext>
	);
}

/** Colours of a target's outline in each state, shared by its CSS and SVG shapes. */
const STATE_COLORS = cn(
	"[--dropzone-paint:color-mix(in_oklab,var(--dropzone-fill)_45%,transparent)] [--dropzone-stroke:var(--dropzone-border)]",
	"group-data-[state=ready]/target:[--dropzone-stroke:color-mix(in_oklab,var(--dropzone-accent)_35%,var(--dropzone-border))]",
	"group-data-[state=armed]/target:[--dropzone-paint:color-mix(in_oklab,var(--dropzone-accent)_6%,transparent)] group-data-[state=armed]/target:[--dropzone-stroke:var(--dropzone-accent)]",
);

/** Opens the file picker of the target it sits in, for keyboards and phones. */
export function MagneticDropzoneBrowse({
	className,
	onClick,
	...props
}: MagneticDropzoneBrowseProps) {
	const target = use(TargetContext);
	useEffect(() => {
		if (!target)
			throw new Error(
				"MagneticDropzoneBrowse must be used inside <MagneticDropzoneTarget>.",
			);
	}, [target]);

	return (
		<button
			type="button"
			data-slot="magnetic-dropzone-browse"
			onClick={(event) => {
				onClick?.(event);
				if (!event.defaultPrevented) target?.browse();
			}}
			className={cn(
				"cursor-pointer rounded-sm font-medium underline decoration-foreground/30 underline-offset-4 outline-none transition-[text-decoration-color] duration-150 hover:decoration-foreground",
				"focus-visible:outline-2 focus-visible:outline-ring focus-visible:outline-solid focus-visible:outline-offset-2",
				className,
			)}
			{...props}
		/>
	);
}
