"use client";

import NumberFlow from "@number-flow/react";
import { useTiks } from "@rexa-developer/tiks/react";
import { XIcon } from "lucide-react";
import {
	AnimatePresence,
	animate,
	type MotionValue,
	motion,
	useMotionValue,
	useReducedMotion,
	useReducedMotionConfig,
} from "motion/react";
import {
	type ChangeEvent,
	type ClipboardEvent,
	type HTMLAttributes,
	type KeyboardEvent,
	type PointerEvent,
	useCallback,
	useEffect,
	useId,
	useRef,
	useState,
} from "react";
import { useWebHaptics } from "web-haptics/react";

import { cn } from "@/lib/utils";

export interface TagMergeTag {
	/** Stable id. A merge keeps the target's id. */
	id: string;
	/** The text shown on the tag. Duplicates are checked case-insensitively against it. */
	label: string;
	/** Optional number shown after the label, for example how many items carry the tag. */
	count?: number;
	/** Anything else you need to carry along. Combine it in `mergeTags`. */
	meta?: Record<string, unknown>;
}

/** Default merge strategy: the target wins and the source is dropped. */
export const keepTarget = (target: TagMergeTag): TagMergeTag => target;

/** Merge strategy that adds the source's count onto the target's. */
export const sumTagCounts = (
	target: TagMergeTag,
	source: TagMergeTag,
): TagMergeTag => ({
	...target,
	count: (target.count ?? 0) + (source.count ?? 0),
});

export interface TagMergeInputProps
	extends Omit<
		HTMLAttributes<HTMLDivElement>,
		"children" | "defaultValue" | "onChange"
	> {
	/** Controlled tags. */
	tags?: TagMergeTag[];
	/** Initial tags when uncontrolled. */
	defaultTags?: TagMergeTag[];
	/** Called with the next list after every add, remove or merge. */
	onTagsChange?: (tags: TagMergeTag[]) => void;
	/** Called once per merge, after the source has collapsed into the target. `merged` is what replaced the target. */
	onMerge?: (
		source: TagMergeTag,
		target: TagMergeTag,
		merged: TagMergeTag,
	) => void;
	/**
	 * Combines two tags into one. Receives the target first. The result keeps the target's id.
	 * @default keepTarget
	 */
	mergeTags?: (target: TagMergeTag, source: TagMergeTag) => TagMergeTag;
	/** Builds a tag from typed text. Defaults to `{ id, label }` with an id made from the label. */
	createTag?: (label: string) => TagMergeTag;
	/** Stops adding at this many tags. Merging and removing still work. */
	maxTags?: number;
	/**
	 * Placeholder for the text field.
	 * @default "Add a tag"
	 */
	placeholder?: string;
	/**
	 * Accessible name of the tag group.
	 * @default "Tags"
	 */
	label?: string;
	/** Renders a hidden input with the labels joined by commas, for native form posts. */
	name?: string;
	/** Disables adding, removing and merging. */
	disabled?: boolean;
	/**
	 * Light tick on a valid drop target, medium impact on merge, error buzz on a duplicate.
	 * @default true
	 */
	haptics?: boolean;
	/**
	 * Soft pop sound on merge.
	 * @default false
	 */
	sound?: boolean;
	/** Class names for the text field. */
	inputClassName?: string;
}

/** The source collapsing into the target. */
const MERGE_SPRING = { type: "spring", stiffness: 380, damping: 34 } as const;
/** A dropped tag returning to its slot. */
const RETURN_SPRING = { type: "spring", stiffness: 520, damping: 36 } as const;
/** The lift when a drag starts, and the shrink over a target. */
const LIFT_SPRING = { type: "spring", stiffness: 600, damping: 34 } as const;
/** Other tags closing the gap. */
const LAYOUT_SPRING = { type: "spring", stiffness: 420, damping: 36 } as const;
/** The target settling after it absorbs the source. */
const BUMP_SPRING = { type: "spring", stiffness: 500, damping: 18 } as const;
const EASE_OUT = [0.23, 1, 0.32, 1] as const;
/** Reduced motion: merges and removals are a short fade. */
const FADE = { duration: 0.12, ease: "easeOut" } as const;

/** Pointer travel before a press becomes a drag. */
const DRAG_THRESHOLD = 4;
/** Extra px around a tag that still counts as dropping on it. */
const HIT_SLOP = 4;
const LIFT_SCALE = 1.04;
/** The dragged tag shrinks a little over a target, previewing the merge. */
const OVER_TARGET_SCALE = 0.94;
const SHAKE = [0, -6, 6, -4, 4, -2, 0];

type TagMotion = {
	x: MotionValue<number>;
	y: MotionValue<number>;
	scale: MotionValue<number>;
	opacity: MotionValue<number>;
};

type Drag = {
	id: string;
	pointerId: number;
	startX: number;
	startY: number;
	/** Past the threshold: the tag is lifted and following the pointer. */
	active: boolean;
	/** Other tags' boxes, measured when the drag starts. */
	rects: { id: string; rect: DOMRect }[];
	/** Layout box of the dragged tag, for the collapse offset. */
	origin: DOMRect | null;
	targetId: string | null;
};

type Merge = {
	/** Stops the collapse; finishing early commits the merge at once. */
	stop: () => void;
	commit: () => void;
};

const normalize = (label: string) => label.trim().toLocaleLowerCase();

const center = (rect: DOMRect) => ({
	x: rect.left + rect.width / 2,
	y: rect.top + rect.height / 2,
});

function makeId(label: string, taken: Set<string>) {
	const base =
		label
			.trim()
			.toLowerCase()
			.replace(/[^a-z0-9]+/g, "-")
			.replace(/^-|-$/g, "") || "tag";
	let id = base;
	for (let n = 2; taken.has(id); n++) id = `${base}-${n}`;
	return id;
}

const tagName = (tag: TagMergeTag) =>
	tag.count === undefined ? tag.label : `${tag.label}, ${tag.count}`;

export function TagMergeInput({
	tags: tagsProp,
	defaultTags = [],
	onTagsChange,
	onMerge,
	mergeTags = keepTarget,
	createTag,
	maxTags,
	placeholder = "Add a tag",
	label = "Tags",
	name,
	disabled = false,
	haptics = true,
	sound = false,
	className,
	inputClassName,
	onBlur,
	...props
}: TagMergeInputProps) {
	const controlled = tagsProp !== undefined;
	const [internalTags, setInternalTags] = useState(defaultTags);
	const tags = controlled ? tagsProp : internalTags;

	// The OS setting, or a surrounding <MotionConfig reducedMotion="always">.
	const prefersReducedMotion = useReducedMotion();
	const configReducedMotion = useReducedMotionConfig();
	const reducedMotion = Boolean(prefersReducedMotion || configReducedMotion);
	const { trigger: haptic } = useWebHaptics();
	const { pop } = useTiks({ respectReducedMotion: false });

	const [draft, setDraft] = useState("");
	const [activeId, setActiveId] = useState<string | null>(null);
	const [draggingId, setDraggingId] = useState<string | null>(null);
	const [targetId, setTargetId] = useState<string | null>(null);
	/** Keyboard merge: the tag being merged, while the user picks a target. */
	const [mergeSourceId, setMergeSourceId] = useState<string | null>(null);
	const [collapsingId, setCollapsingId] = useState<string | null>(null);
	const [announcement, setAnnouncement] = useState("");

	const descriptionId = useId();
	const mergeDescriptionId = useId();

	const tagsRef = useRef(tags);
	tagsRef.current = tags;
	const motionsRef = useRef(new Map<string, TagMotion>());
	const pillsRef = useRef(new Map<string, HTMLElement>());
	const buttonsRef = useRef(new Map<string, HTMLElement>());
	const inputRef = useRef<HTMLInputElement>(null);
	const dragRef = useRef<Drag | null>(null);
	const mergeRef = useRef<Merge | null>(null);
	/** Where focus goes once the next render has the new list. */
	const pendingFocusRef = useRef<string | "input" | null>(null);

	const atLimit = maxTags !== undefined && tags.length >= maxTags;

	const announce = useCallback((message: string) => {
		// Clear first so repeating the same message is still read out.
		setAnnouncement("");
		window.requestAnimationFrame(() => setAnnouncement(message));
	}, []);

	const commitTags = useCallback(
		(next: TagMergeTag[]) => {
			tagsRef.current = next;
			if (!controlled) setInternalTags(next);
			onTagsChange?.(next);
		},
		[controlled, onTagsChange],
	);

	const registerMotion = useCallback((id: string, motion: TagMotion | null) => {
		if (motion) motionsRef.current.set(id, motion);
		else motionsRef.current.delete(id);
	}, []);

	const registerPill = useCallback((id: string, el: HTMLElement | null) => {
		if (el) pillsRef.current.set(id, el);
		else pillsRef.current.delete(id);
	}, []);

	const registerButton = useCallback((id: string, el: HTMLElement | null) => {
		if (el) buttonsRef.current.set(id, el);
		else buttonsRef.current.delete(id);
	}, []);

	useEffect(() => {
		const focusTarget = pendingFocusRef.current;
		if (focusTarget === null) return;
		pendingFocusRef.current = null;
		if (focusTarget === "input") inputRef.current?.focus();
		else buttonsRef.current.get(focusTarget)?.focus();
	});

	// Keep the roving tab stop on a tag that still exists.
	useEffect(() => {
		if (activeId !== null && !tags.some((tag) => tag.id === activeId)) {
			setActiveId(null);
		}
	}, [tags, activeId]);

	const pulse = (id: string) => {
		const motion = motionsRef.current.get(id);
		if (!motion || reducedMotion) return;
		animate(motion.scale, [1, 1.06, 1], { duration: 0.28, ease: "easeOut" });
	};

	const shake = (id: string) => {
		const motion = motionsRef.current.get(id);
		if (haptics) void haptic("error");
		if (!motion || reducedMotion) return;
		animate(motion.x, SHAKE, { duration: 0.32, ease: "easeOut" });
	};

	/** Ends a running merge animation and applies it right away. */
	const flushMerge = () => {
		const merge = mergeRef.current;
		if (!merge) return;
		merge.stop();
		merge.commit();
	};

	/**
	 * Collapses the source into the target, then replaces the target with the
	 * merged tag and drops the source. `offset` is where the source is now,
	 * relative to its slot.
	 */
	const runMerge = (
		sourceId: string,
		mergeTargetId: string,
		offset: { x: number; y: number },
	) => {
		flushMerge();
		const sourceEl = pillsRef.current.get(sourceId);
		const targetEl = pillsRef.current.get(mergeTargetId);
		const motion = motionsRef.current.get(sourceId);
		if (!sourceEl || !targetEl || !motion) return;

		let committed = false;
		const commit = () => {
			if (committed) return;
			committed = true;
			mergeRef.current = null;
			const list = tagsRef.current;
			const source = list.find((tag) => tag.id === sourceId);
			const target = list.find((tag) => tag.id === mergeTargetId);
			setCollapsingId(null);
			if (!source || !target) return;
			const merged = { ...mergeTags(target, source), id: target.id };
			commitTags(
				list
					.filter((tag) => tag.id !== sourceId)
					.map((tag) => (tag.id === target.id ? merged : tag)),
			);
			onMerge?.(source, target, merged);
			setActiveId(target.id);
			pendingFocusRef.current = target.id;
			announce(`Merged ${source.label} into ${target.label}.`);
			const targetMotion = motionsRef.current.get(target.id);
			if (targetMotion && !reducedMotion) {
				targetMotion.scale.set(1.03);
				animate(targetMotion.scale, 1, BUMP_SPRING);
			}
		};

		if (haptics) void haptic("medium");
		if (sound) pop();
		setCollapsingId(sourceId);

		if (reducedMotion) {
			const fade = animate(motion.opacity, 0, FADE);
			mergeRef.current = {
				stop: () => fade.stop(),
				commit,
			};
			fade.then(commit);
			return;
		}

		// Translate is measured from the slot, so remove the transform we already have.
		const from = center(sourceEl.getBoundingClientRect());
		const to = center(targetEl.getBoundingClientRect());
		const root = sourceEl.offsetParent as HTMLElement | null;
		const zoom =
			root && root.offsetWidth > 0
				? root.getBoundingClientRect().width / root.offsetWidth
				: 1;
		const dx = (to.x - from.x) / zoom + offset.x;
		const dy = (to.y - from.y) / zoom + offset.y;

		const controls = [
			animate(motion.x, dx, MERGE_SPRING),
			animate(motion.y, dy, MERGE_SPRING),
			animate(motion.scale, 0.5, MERGE_SPRING),
			animate(motion.opacity, 0, { duration: 0.22, ease: EASE_OUT }),
		];
		mergeRef.current = {
			stop: () => {
				for (const control of controls) control.stop();
			},
			commit,
		};
		// Commit as the source reaches the target, not when the spring fully rests.
		const timer = window.setTimeout(commit, 260);
		const stop = mergeRef.current.stop;
		mergeRef.current.stop = () => {
			window.clearTimeout(timer);
			stop();
		};
	};

	const returnToSlot = (id: string) => {
		const motion = motionsRef.current.get(id);
		if (!motion) return;
		if (reducedMotion) {
			motion.x.set(0);
			motion.y.set(0);
			motion.scale.set(1);
			return;
		}
		animate(motion.x, 0, RETURN_SPRING);
		animate(motion.y, 0, RETURN_SPRING);
		animate(motion.scale, 1, RETURN_SPRING);
	};

	const addLabels = (labels: string[]) => {
		let next = tagsRef.current;
		const taken = new Set(next.map((tag) => tag.id));
		const added: string[] = [];
		for (const raw of labels) {
			const text = raw.trim();
			if (!text) continue;
			const duplicate = next.find(
				(tag) => normalize(tag.label) === normalize(text),
			);
			if (duplicate) {
				shake(duplicate.id);
				announce(`${duplicate.label} is already a tag.`);
				continue;
			}
			if (maxTags !== undefined && next.length >= maxTags) {
				announce(`You can add up to ${maxTags} tags.`);
				break;
			}
			const tag = createTag ? createTag(text) : { id: "", label: text };
			const id = tag.id || makeId(text, taken);
			taken.add(id);
			next = [...next, { ...tag, id }];
			added.push(text);
		}
		if (added.length > 0) {
			commitTags(next);
			announce(`Added ${added.join(", ")}.`);
		}
		return added.length > 0;
	};

	const removeTag = (id: string, focusAfter: "previous" | "input") => {
		flushMerge();
		const list = tagsRef.current;
		const index = list.findIndex((tag) => tag.id === id);
		if (index === -1) return;
		const removed = list[index];
		const next = list.filter((tag) => tag.id !== id);
		commitTags(next);
		if (mergeSourceId !== null) setMergeSourceId(null);
		announce(`Removed ${removed.label}.`);
		const neighbour = next[Math.max(0, index - 1)];
		if (focusAfter === "previous" && neighbour) {
			setActiveId(neighbour.id);
			pendingFocusRef.current = neighbour.id;
		} else {
			pendingFocusRef.current = "input";
		}
	};

	const focusTag = (id: string) => {
		setActiveId(id);
		buttonsRef.current.get(id)?.focus();
	};

	// Pointer drag ---------------------------------------------------------

	const handlePointerDown = (event: PointerEvent<HTMLElement>, id: string) => {
		if (disabled || event.button !== 0) return;
		if ((event.target as HTMLElement).closest("[data-tag-remove]")) return;
		// A new drag finishes any merge still collapsing, so no ghost is left.
		flushMerge();
		const keyboardSource = mergeSourceId;
		if (keyboardSource !== null) {
			// In keyboard merge mode a tap picks the target.
			event.preventDefault();
			setMergeSourceId(null);
			setTargetId(null);
			if (id !== keyboardSource) runMerge(keyboardSource, id, { x: 0, y: 0 });
			return;
		}
		try {
			event.currentTarget.setPointerCapture(event.pointerId);
		} catch {
			// Synthetic events can't capture; the drag still works inside the tag.
		}
		dragRef.current = {
			id,
			pointerId: event.pointerId,
			startX: event.clientX,
			startY: event.clientY,
			active: false,
			rects: [],
			origin: null,
			targetId: null,
		};
	};

	const handlePointerMove = (event: PointerEvent<HTMLElement>) => {
		const drag = dragRef.current;
		if (!drag || drag.pointerId !== event.pointerId) return;
		const motion = motionsRef.current.get(drag.id);
		if (!motion) return;
		const dx = event.clientX - drag.startX;
		const dy = event.clientY - drag.startY;

		if (!drag.active) {
			if (Math.hypot(dx, dy) < DRAG_THRESHOLD) return;
			drag.active = true;
			drag.origin =
				pillsRef.current.get(drag.id)?.getBoundingClientRect() ?? null;
			drag.rects = [];
			for (const [id, el] of pillsRef.current) {
				if (id !== drag.id)
					drag.rects.push({ id, rect: el.getBoundingClientRect() });
			}
			setDraggingId(drag.id);
			setActiveId(drag.id);
			if (!reducedMotion) animate(motion.scale, LIFT_SCALE, LIFT_SPRING);
		}

		const el = pillsRef.current.get(drag.id);
		const root = el?.offsetParent as HTMLElement | null | undefined;
		const zoom =
			root && root.offsetWidth > 0
				? root.getBoundingClientRect().width / root.offsetWidth
				: 1;
		motion.x.set(dx / zoom);
		motion.y.set(dy / zoom);

		const hit = drag.rects.find(
			({ rect }) =>
				event.clientX >= rect.left - HIT_SLOP &&
				event.clientX <= rect.right + HIT_SLOP &&
				event.clientY >= rect.top - HIT_SLOP &&
				event.clientY <= rect.bottom + HIT_SLOP,
		);
		const nextTarget = hit?.id ?? null;
		if (nextTarget !== drag.targetId) {
			drag.targetId = nextTarget;
			setTargetId(nextTarget);
			if (nextTarget) {
				pulse(nextTarget);
				if (haptics) void haptic("selection");
			}
			if (!reducedMotion) {
				animate(
					motion.scale,
					nextTarget ? OVER_TARGET_SCALE : LIFT_SCALE,
					LIFT_SPRING,
				);
			}
		}
	};

	const endDrag = (event: PointerEvent<HTMLElement>, cancelled: boolean) => {
		const drag = dragRef.current;
		if (!drag || drag.pointerId !== event.pointerId) return;
		dragRef.current = null;
		if (!drag.active) {
			if (!cancelled) focusTag(drag.id);
			return;
		}
		setDraggingId(null);
		setTargetId(null);
		const motion = motionsRef.current.get(drag.id);
		if (!cancelled && drag.targetId && motion) {
			runMerge(drag.id, drag.targetId, {
				x: motion.x.get(),
				y: motion.y.get(),
			});
		} else {
			returnToSlot(drag.id);
		}
	};

	useEffect(() => {
		if (draggingId === null) return;
		const onKey = (event: globalThis.KeyboardEvent) => {
			if (event.key !== "Escape") return;
			const drag = dragRef.current;
			if (!drag) return;
			dragRef.current = null;
			setDraggingId(null);
			setTargetId(null);
			returnToSlot(drag.id);
		};
		window.addEventListener("keydown", onKey);
		return () => window.removeEventListener("keydown", onKey);
	});

	useEffect(
		() => () => {
			mergeRef.current?.stop();
		},
		[],
	);

	// Keyboard -------------------------------------------------------------

	const startKeyboardMerge = (sourceId: string) => {
		const list = tagsRef.current;
		if (list.length < 2) {
			announce("Add another tag to merge into.");
			return;
		}
		flushMerge();
		const index = list.findIndex((tag) => tag.id === sourceId);
		const candidate = list[index + 1] ?? list[index - 1];
		setMergeSourceId(sourceId);
		setTargetId(candidate.id);
		focusTag(candidate.id);
		pulse(candidate.id);
		const source = list[index];
		announce(
			`Merge mode: choose a tag to merge ${source.label} into. Arrow keys to choose, Enter to merge, Escape to cancel.`,
		);
	};

	const cancelKeyboardMerge = () => {
		const sourceId = mergeSourceId;
		setMergeSourceId(null);
		setTargetId(null);
		if (sourceId) focusTag(sourceId);
		announce("Merge cancelled.");
	};

	const handleTagKeyDown = (event: KeyboardEvent<HTMLElement>, id: string) => {
		const list = tagsRef.current;
		const index = list.findIndex((tag) => tag.id === id);
		if (index === -1) return;

		if (mergeSourceId !== null) {
			const candidates = list.filter((tag) => tag.id !== mergeSourceId);
			const at = candidates.findIndex((tag) => tag.id === id);
			let next: TagMergeTag | undefined;
			switch (event.key) {
				case "ArrowLeft":
				case "ArrowUp":
					next = candidates[(at - 1 + candidates.length) % candidates.length];
					break;
				case "ArrowRight":
				case "ArrowDown":
					next = candidates[(at + 1) % candidates.length];
					break;
				case "Home":
					next = candidates[0];
					break;
				case "End":
					next = candidates[candidates.length - 1];
					break;
				case "Enter":
				case " ": {
					event.preventDefault();
					const sourceId = mergeSourceId;
					setMergeSourceId(null);
					setTargetId(null);
					if (id !== sourceId) runMerge(sourceId, id, { x: 0, y: 0 });
					return;
				}
				case "Escape":
					event.preventDefault();
					event.stopPropagation();
					cancelKeyboardMerge();
					return;
				case "Tab":
					setMergeSourceId(null);
					setTargetId(null);
					return;
				default:
					return;
			}
			event.preventDefault();
			if (next) {
				setTargetId(next.id);
				focusTag(next.id);
				pulse(next.id);
			}
			return;
		}

		switch (event.key) {
			case "ArrowLeft":
			case "ArrowUp":
				event.preventDefault();
				if (index > 0) focusTag(list[index - 1].id);
				return;
			case "ArrowRight":
			case "ArrowDown":
				event.preventDefault();
				if (index < list.length - 1) focusTag(list[index + 1].id);
				else inputRef.current?.focus();
				return;
			case "Home":
				event.preventDefault();
				focusTag(list[0].id);
				return;
			case "End":
				event.preventDefault();
				focusTag(list[list.length - 1].id);
				return;
			case "Backspace":
			case "Delete":
				event.preventDefault();
				if (!disabled) {
					removeTag(
						id,
						event.key === "Delete" && index === 0 ? "input" : "previous",
					);
				}
				return;
			case "m":
			case "M":
			case "Enter":
			case " ":
				if (event.metaKey || event.ctrlKey || event.altKey) return;
				event.preventDefault();
				if (!disabled) startKeyboardMerge(id);
				return;
			default:
				// Typing on a tag goes to the field.
				if (event.key.length === 1 && !event.metaKey && !event.ctrlKey) {
					inputRef.current?.focus();
				}
		}
	};

	const handleInputKeyDown = (event: KeyboardEvent<HTMLInputElement>) => {
		const list = tagsRef.current;
		if (event.key === "Enter") {
			if (draft.trim() === "") return;
			event.preventDefault();
			if (atLimit) {
				announce(`You can add up to ${maxTags} tags.`);
				return;
			}
			if (addLabels([draft])) setDraft("");
			return;
		}
		const caretAtStart =
			event.currentTarget.selectionStart === 0 &&
			event.currentTarget.selectionEnd === 0;
		if (
			(event.key === "Backspace" || event.key === "ArrowLeft") &&
			caretAtStart &&
			list.length > 0
		) {
			event.preventDefault();
			focusTag(list[list.length - 1].id);
		}
	};

	const handleInputChange = (event: ChangeEvent<HTMLInputElement>) => {
		const value = event.target.value;
		if (!value.includes(",")) {
			setDraft(value);
			return;
		}
		// A comma commits everything before it and keeps the rest as the draft.
		const parts = value.split(",");
		const rest = parts.pop() ?? "";
		// A rejected duplicate stays in the field, like it does on Enter.
		setDraft(addLabels(parts) ? rest.trimStart() : value.replace(/,\s*$/, ""));
	};

	const handlePaste = (event: ClipboardEvent<HTMLInputElement>) => {
		const text = event.clipboardData.getData("text");
		if (!/[,\n]/.test(text) || atLimit) return;
		event.preventDefault();
		const parts = text.split(/[,\n]/);
		addLabels([draft + parts[0], ...parts.slice(1)]);
		setDraft("");
	};

	const tabStop = activeId ?? tags[0]?.id ?? null;
	const mergeSource = tags.find((tag) => tag.id === mergeSourceId);

	return (
		<div
			data-slot="tag-merge-input"
			data-disabled={disabled ? "" : undefined}
			data-dragging={draggingId ? "" : undefined}
			className={cn(
				"relative flex min-h-11 w-full flex-wrap items-center gap-1.5 rounded-xl border border-input bg-background p-1.5 text-sm shadow-xs transition-[border-color,box-shadow] duration-150 focus-within:border-ring focus-within:ring-[3px] focus-within:ring-ring/30 dark:bg-input/30",
				disabled && "pointer-events-none opacity-60",
				draggingId && "cursor-grabbing",
				className,
			)}
			onBlur={(event) => {
				onBlur?.(event);
				// Leaving the field ends keyboard merge mode.
				if (
					mergeSourceId !== null &&
					!event.currentTarget.contains(event.relatedTarget as Node | null)
				) {
					setMergeSourceId(null);
					setTargetId(null);
				}
			}}
			{...props}
		>
			<div
				role="group"
				aria-label={label}
				data-slot="tag-merge-input-tags"
				className="contents"
			>
				<AnimatePresence initial={false} mode="popLayout">
					{tags.map((tag) => (
						<TagItem
							key={tag.id}
							tag={tag}
							tabbable={tabStop === tag.id && mergeSourceId === null}
							disabled={disabled}
							dragging={draggingId === tag.id}
							target={targetId === tag.id}
							mergeSource={mergeSourceId === tag.id}
							collapsing={collapsingId === tag.id}
							reducedMotion={reducedMotion}
							describedBy={
								mergeSourceId !== null ? mergeDescriptionId : descriptionId
							}
							registerMotion={registerMotion}
							registerPill={registerPill}
							registerButton={registerButton}
							onPointerDown={handlePointerDown}
							onPointerMove={handlePointerMove}
							onPointerUp={(event) => endDrag(event, false)}
							onPointerCancel={(event) => endDrag(event, true)}
							onKeyDown={handleTagKeyDown}
							onFocus={() => setActiveId(tag.id)}
							onRemove={() => removeTag(tag.id, "input")}
						/>
					))}
				</AnimatePresence>
			</div>
			<motion.input
				layout="position"
				transition={reducedMotion ? { duration: 0 } : LAYOUT_SPRING}
				ref={inputRef}
				data-slot="tag-merge-input-field"
				type="text"
				value={draft}
				disabled={disabled}
				readOnly={atLimit}
				placeholder={atLimit ? `${maxTags} tag limit` : placeholder}
				aria-label={placeholder}
				aria-describedby={atLimit ? `${descriptionId}-limit` : undefined}
				enterKeyHint="done"
				autoComplete="off"
				onChange={handleInputChange}
				onKeyDown={handleInputKeyDown}
				onPaste={handlePaste}
				onFocus={() => {
					if (mergeSourceId !== null) {
						setMergeSourceId(null);
						setTargetId(null);
					}
				}}
				className={cn(
					"h-7 min-w-[6.5rem] flex-1 bg-transparent px-1.5 text-foreground outline-none placeholder:text-muted-foreground/80 read-only:cursor-default",
					inputClassName,
				)}
			/>
			{name ? (
				<input
					type="hidden"
					name={name}
					value={tags.map((tag) => tag.label).join(",")}
				/>
			) : null}
			<span id={descriptionId} hidden>
				Drag onto another tag, or press M, to merge. Backspace removes it.
			</span>
			<span id={mergeDescriptionId} hidden>
				{mergeSource
					? `Press Enter to merge ${mergeSource.label} into this tag, or Escape to cancel.`
					: ""}
			</span>
			{atLimit ? (
				<span id={`${descriptionId}-limit`} hidden>
					Tag limit reached. You can still merge or remove tags.
				</span>
			) : null}
			<span aria-live="polite" aria-atomic className="sr-only">
				{announcement}
			</span>
		</div>
	);
}

interface TagItemProps {
	tag: TagMergeTag;
	tabbable: boolean;
	disabled: boolean;
	dragging: boolean;
	target: boolean;
	mergeSource: boolean;
	collapsing: boolean;
	reducedMotion: boolean;
	describedBy: string;
	registerMotion: (id: string, motion: TagMotion | null) => void;
	registerPill: (id: string, el: HTMLElement | null) => void;
	registerButton: (id: string, el: HTMLElement | null) => void;
	onPointerDown: (event: PointerEvent<HTMLElement>, id: string) => void;
	onPointerMove: (event: PointerEvent<HTMLElement>) => void;
	onPointerUp: (event: PointerEvent<HTMLElement>) => void;
	onPointerCancel: (event: PointerEvent<HTMLElement>) => void;
	onKeyDown: (event: KeyboardEvent<HTMLElement>, id: string) => void;
	onFocus: () => void;
	onRemove: () => void;
}

function TagItem({
	tag,
	tabbable,
	disabled,
	dragging,
	target,
	mergeSource,
	collapsing,
	reducedMotion,
	describedBy,
	registerMotion,
	registerPill,
	registerButton,
	onPointerDown,
	onPointerMove,
	onPointerUp,
	onPointerCancel,
	onKeyDown,
	onFocus,
	onRemove,
}: TagItemProps) {
	const x = useMotionValue(0);
	const y = useMotionValue(0);
	const scale = useMotionValue(1);
	const opacity = useMotionValue(1);
	const { id } = tag;

	useEffect(() => {
		registerMotion(id, { x, y, scale, opacity });
		return () => registerMotion(id, null);
	}, [id, x, y, scale, opacity, registerMotion]);

	return (
		<motion.span
			layout="position"
			data-slot="tag-merge-input-item"
			initial={reducedMotion ? { opacity: 0 } : { opacity: 0, scale: 0.85 }}
			animate={{ opacity: 1, scale: 1 }}
			exit={
				collapsing
					? { opacity: 0, transition: { duration: 0 } }
					: reducedMotion
						? { opacity: 0, transition: FADE }
						: {
								opacity: 0,
								scale: 0.85,
								transition: { duration: 0.15, ease: EASE_OUT },
							}
			}
			transition={
				reducedMotion
					? { ...FADE, layout: { duration: 0 } }
					: { duration: 0.18, ease: EASE_OUT, layout: LAYOUT_SPRING }
			}
			className={cn("relative inline-flex", (dragging || collapsing) && "z-10")}
		>
			<motion.span
				ref={(el) => registerPill(id, el)}
				data-slot="tag-merge-input-tag"
				data-tag-id={id}
				data-dragging={dragging ? "" : undefined}
				data-merge-target={target ? "" : undefined}
				data-merge-source={mergeSource ? "" : undefined}
				style={{ x, y, scale, opacity }}
				onPointerDown={(event) => onPointerDown(event, id)}
				onPointerMove={onPointerMove}
				onPointerUp={onPointerUp}
				onPointerCancel={onPointerCancel}
				onLostPointerCapture={onPointerCancel}
				className={cn(
					"group/tag inline-flex h-7 touch-none select-none items-center gap-1 rounded-lg border border-border/70 bg-secondary ps-2.5 pe-1 font-medium text-[13px] text-secondary-foreground transition-[background-color,border-color,box-shadow,color] duration-150 [-webkit-tap-highlight-color:transparent]",
					!disabled && "cursor-grab",
					"has-[[data-slot=tag-merge-input-tag-button]:focus-visible]:ring-2 has-[[data-slot=tag-merge-input-tag-button]:focus-visible]:ring-ring/60 has-[[data-slot=tag-merge-input-tag-button]:focus-visible]:ring-offset-1 has-[[data-slot=tag-merge-input-tag-button]:focus-visible]:ring-offset-background",
					dragging &&
						"cursor-grabbing border-border bg-background shadow-black/10 shadow-lg dark:bg-secondary dark:shadow-black/40",
					target &&
						"border-primary/60 bg-primary/10 text-foreground ring-2 ring-primary/25 dark:bg-primary/20",
					mergeSource &&
						"border-foreground/40 border-dashed bg-transparent text-muted-foreground",
				)}
			>
				<span
					ref={(el) => registerButton(id, el)}
					role="button"
					data-slot="tag-merge-input-tag-button"
					tabIndex={tabbable ? 0 : -1}
					aria-label={tagName(tag)}
					aria-describedby={describedBy}
					aria-disabled={disabled || undefined}
					onKeyDown={(event) => onKeyDown(event, id)}
					onFocus={onFocus}
					className="inline-flex items-center gap-1.5 whitespace-nowrap leading-none outline-none"
				>
					<span>{tag.label}</span>
					{tag.count !== undefined ? (
						<span
							aria-hidden
							className="rounded-md bg-foreground/[0.07] px-1 py-0.5 text-[11px] text-muted-foreground tabular-nums leading-none dark:bg-foreground/10"
						>
							<NumberFlow value={tag.count} />
						</span>
					) : null}
				</span>
				<button
					type="button"
					data-tag-remove
					data-slot="tag-merge-input-remove"
					tabIndex={-1}
					disabled={disabled}
					aria-label={`Remove ${tag.label}`}
					onClick={onRemove}
					className="inline-flex size-5 cursor-pointer items-center justify-center rounded-md text-muted-foreground/80 outline-none transition-[background-color,color,transform] duration-150 active:scale-90 [@media(hover:hover)_and_(pointer:fine)]:hover:bg-foreground/10 [@media(hover:hover)_and_(pointer:fine)]:hover:text-foreground"
				>
					<XIcon aria-hidden className="size-3" strokeWidth={2.5} />
				</button>
			</motion.span>
		</motion.span>
	);
}
