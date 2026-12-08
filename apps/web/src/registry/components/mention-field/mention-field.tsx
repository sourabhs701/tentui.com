"use client";

import { useTiks } from "@rexa-developer/tiks/react";
import {
	AnimatePresence,
	domAnimation,
	LazyMotion,
	m,
	useReducedMotion,
} from "motion/react";
import {
	type ChangeEvent,
	type ComponentProps,
	type KeyboardEvent,
	type MouseEvent,
	type ReactNode,
	type Ref,
	useEffect,
	useId,
	useImperativeHandle,
	useLayoutEffect,
	useRef,
	useState,
} from "react";
import { useWebHaptics } from "web-haptics/react";

import { cn } from "@/lib/utils";

// Motion. Pills spring in from 0.8 with a little bounce and leave on a fast
// fade; the list scales in from the caret on a short ease-out, so opening it
// with "@" never feels slower than typing.
const pillSpring = {
	type: "spring",
	visualDuration: 0.26,
	bounce: 0.2,
} as const;
const pillExit = { duration: 0.12, ease: [0.4, 0, 1, 1] } as const;
const avatarPop = {
	duration: 0.28,
	times: [0, 0.45, 1] as number[],
	ease: "easeOut",
	delay: 0.05,
} as const;
const easeOut = [0.23, 1, 0.32, 1] as const;
const listIn = { duration: 0.16, ease: easeOut } as const;
const listOut = { duration: 0.1, ease: easeOut } as const;
const highlightSpring = {
	type: "spring",
	visualDuration: 0.18,
	bounce: 0,
} as const;
const reducedFade = { duration: 0.1, ease: "linear" } as const;
/** Px between the field and the list, and the list's inset from the caret. */
const LIST_GAP = 6;
/** The list's width (`w-72`). Narrower fields get a full-width list. */
const LIST_WIDTH = 288;

// Mid-tone fills that keep white initials legible in both themes.
const AVATAR_TINTS = [
	"bg-violet-500",
	"bg-sky-600",
	"bg-emerald-600",
	"bg-amber-600",
	"bg-rose-500",
	"bg-indigo-500",
	"bg-teal-600",
	"bg-fuchsia-600",
];

export interface MentionPerson {
	/** Stable id, used to dedupe and as the React key. */
	id: string;
	/** Display name, shown in the pill and the suggestion row. */
	name: string;
	/** Handle without the `@`, matched by the query and shown in the row. */
	handle: string;
	/** Image URL for the round avatar. Falls back to tinted initials. */
	avatar?: string;
}

export interface MentionFieldHandle {
	/** Focus the text input. */
	focus: () => void;
	/** Remove every pill and clear the typed text. */
	clear: () => void;
}

export interface MentionFieldProps
	extends Omit<
		ComponentProps<"div">,
		"defaultValue" | "onChange" | "ref" | "children"
	> {
	/** Everyone who can be mentioned. Typing `@` filters by name and handle. */
	people: MentionPerson[];
	/** Selected people, in order. Use with `onValueChange` for controlled state. */
	value?: MentionPerson[];
	/** Initially selected people when uncontrolled. */
	defaultValue?: MentionPerson[];
	/** Called with the new list whenever a pill is added or removed. */
	onValueChange?: (people: MentionPerson[]) => void;
	/** Called as the typed text changes. Pills are not part of the text. */
	onTextChange?: (text: string) => void;
	/** Most people that can be mentioned. At the limit, `@` shows `limitMessage`. */
	maxMentions?: number;
	/** Placeholder shown while there are no pills and no text. */
	placeholder?: string;
	/** Disable typing, selection, and removal. */
	disabled?: boolean;
	/** Form field name. Submits the selected ids, comma separated. */
	name?: string;
	/** Rendered when nothing matches the query. */
	emptyMessage?: ReactNode | ((query: string) => ReactNode);
	/** Rendered instead of suggestions once `maxMentions` is reached. */
	limitMessage?: ReactNode | ((max: number) => ReactNode);
	/** Play a soft pop when a pill is added. */
	sound?: boolean;
	/** Fire a light haptic tick on supported devices when a pill is added. */
	haptics?: boolean;
	/** Class names for the bordered control that holds pills and the input. */
	controlClassName?: string;
	/** Imperative handle with `focus()` and `clear()`. */
	ref?: Ref<MentionFieldHandle>;
}

type Trigger = { start: number; query: string };

/** The `@query` that ends at the caret, if the `@` starts a word. */
function getTrigger(text: string, caret: number): Trigger | null {
	const match = /(^|\s)@([^\s@]*)$/.exec(text.slice(0, caret));
	if (!match) return null;
	const query = match[2] ?? "";
	return { start: caret - query.length - 1, query };
}

/** Prefix matches on the name, a name word, or the handle rank first. */
function rank(person: MentionPerson, query: string) {
	if (!query) return 0;
	const q = query.toLowerCase();
	const name = person.name.toLowerCase();
	const handle = person.handle.toLowerCase();
	if (name.startsWith(q) || handle.startsWith(q)) return 0;
	if (name.split(/\s+/).some((word) => word.startsWith(q))) return 1;
	if (name.includes(q) || handle.includes(q)) return 2;
	return -1;
}

function initials(name: string) {
	const words = name.trim().split(/\s+/);
	const first = words[0]?.[0] ?? "";
	const last = words.length > 1 ? (words[words.length - 1]?.[0] ?? "") : "";
	return (first + last).toUpperCase();
}

function tintFor(id: string) {
	let hash = 0;
	for (let i = 0; i < id.length; i++) hash = (hash * 31 + id.charCodeAt(i)) | 0;
	return AVATAR_TINTS[Math.abs(hash) % AVATAR_TINTS.length];
}

function Avatar({
	person,
	className,
}: {
	person: MentionPerson;
	className?: string;
}) {
	if (person.avatar) {
		return (
			// biome-ignore lint/performance/noImgElement: standalone registry component cannot depend on next/image
			<img
				src={person.avatar}
				alt=""
				draggable={false}
				className={cn("block shrink-0 rounded-full object-cover", className)}
			/>
		);
	}
	return (
		<span
			aria-hidden="true"
			className={cn(
				"flex shrink-0 select-none items-center justify-center rounded-full font-semibold text-[0.6rem] text-white leading-none",
				tintFor(person.id),
				className,
			)}
		>
			{initials(person.name)}
		</span>
	);
}

export function MentionField({
	people,
	value: valueProp,
	defaultValue,
	onValueChange,
	onTextChange,
	maxMentions,
	placeholder = "Mention someone with @",
	disabled = false,
	name,
	emptyMessage,
	limitMessage,
	sound = false,
	haptics = true,
	controlClassName,
	ref,
	className,
	"aria-label": ariaLabel,
	"aria-labelledby": ariaLabelledBy,
	...props
}: MentionFieldProps) {
	const reducedMotion = useReducedMotion() ?? false;
	const { trigger: haptic } = useWebHaptics();
	// Sound stays on under reduced motion; only movement is reduced.
	const { pop } = useTiks({ volume: 0.3, respectReducedMotion: false });

	const controlled = valueProp !== undefined;
	const [internalValue, setInternalValue] = useState<MentionPerson[]>(
		() => defaultValue ?? [],
	);
	const value = controlled ? valueProp : internalValue;
	// The latest selection, updated before React re-renders, so a second
	// select in the same tick (a double click mid-animation) can't duplicate.
	const valueRef = useRef(value);
	valueRef.current = value;

	const [text, setText] = useState("");
	const [caret, setCaret] = useState(0);
	const [focused, setFocused] = useState(false);
	const [dismissedAt, setDismissedAt] = useState<number | null>(null);
	const [active, setActive] = useState(0);
	const [announcement, setAnnouncement] = useState("");
	const [listPlacement, setListPlacement] = useState({
		left: 0,
		origin: 0,
		stretch: false,
	});
	/** Ids added since mount: only their avatars pop. */
	const freshRef = useRef(new Set<string>());
	const pendingCaretRef = useRef<number | null>(null);

	const rootRef = useRef<HTMLDivElement>(null);
	const inputRef = useRef<HTMLInputElement>(null);
	const listRef = useRef<HTMLDivElement>(null);

	const ids = useId().replace(/[^\w-]/g, "");
	const listId = `mention-field-${ids}-list`;
	const optionId = (index: number) => `mention-field-${ids}-option-${index}`;

	const trigger = getTrigger(text, caret);
	const open =
		focused && !disabled && trigger !== null && trigger.start !== dismissedAt;
	const atLimit = maxMentions !== undefined && value.length >= maxMentions;
	const query = trigger?.query ?? "";

	const selectedIds = new Set(value.map((person) => person.id));
	const options = atLimit
		? []
		: people
				.filter((person) => !selectedIds.has(person.id))
				.map((person, index) => ({ person, index, score: rank(person, query) }))
				.filter((entry) => entry.score >= 0)
				.sort((a, b) => a.score - b.score || a.index - b.index)
				.map((entry) => entry.person);
	const activeIndex = Math.min(active, Math.max(0, options.length - 1));
	const status = !open
		? "closed"
		: atLimit
			? "limit"
			: options.length === 0
				? "empty"
				: "options";

	const commit = (next: MentionPerson[]) => {
		valueRef.current = next;
		if (!controlled) setInternalValue(next);
		onValueChange?.(next);
	};

	const updateText = (next: string, nextCaret: number) => {
		setText(next);
		setCaret(nextCaret);
		onTextChange?.(next);
	};

	const select = (person: MentionPerson) => {
		const current = valueRef.current;
		if (
			current.some((entry) => entry.id === person.id) ||
			(maxMentions !== undefined && current.length >= maxMentions)
		) {
			return;
		}
		commit([...current, person]);
		freshRef.current.add(person.id);
		if (trigger) {
			// Drop the `@query`; any text around it stays.
			const next = text.slice(0, trigger.start) + text.slice(caret);
			pendingCaretRef.current = trigger.start;
			updateText(next, trigger.start);
		}
		setActive(0);
		setAnnouncement(`Added ${person.name}`);
		if (haptics) void haptic("light");
		if (sound) pop();
		inputRef.current?.focus();
	};

	const remove = (person: MentionPerson) => {
		const next = valueRef.current.filter((entry) => entry.id !== person.id);
		if (next.length === valueRef.current.length) return;
		commit(next);
		freshRef.current.delete(person.id);
		setAnnouncement(`Removed ${person.name}`);
		inputRef.current?.focus();
	};

	useImperativeHandle(ref, () => ({
		focus: () => inputRef.current?.focus(),
		clear: () => {
			commit([]);
			freshRef.current.clear();
			updateText("", 0);
		},
	}));

	// Put the caret where the removed `@query` started.
	useLayoutEffect(() => {
		const at = pendingCaretRef.current;
		if (at === null) return;
		pendingCaretRef.current = null;
		inputRef.current?.setSelectionRange(at, at);
	});

	// Anchor the list under the caret when it fits there. Near the field's
	// start it sits flush with the field's left edge, and in a narrow field
	// (a phone) it spans the full width, so it never floats a few pixels off
	// either edge.
	// biome-ignore lint/correctness/useExhaustiveDependencies: re-measure when the pills reflow
	useLayoutEffect(() => {
		const root = rootRef.current;
		const input = inputRef.current;
		const list = listRef.current;
		if (!open || !root || !input) return;
		const rootRect = root.getBoundingClientRect();
		const inputRect = input.getBoundingClientRect();
		const stretch = rootRect.width < LIST_WIDTH + 48;
		const width = stretch ? rootRect.width : (list?.offsetWidth ?? LIST_WIDTH);
		const caret = inputRect.left - rootRect.left;
		const room = rootRect.width - width;
		let left = caret - LIST_GAP;
		if (stretch || left < 16) left = 0;
		else if (left > room) left = room;
		// Scale in from the point under the caret.
		const origin = Math.max(0, Math.min(width, caret - left));
		setListPlacement((prev) =>
			prev.left === left && prev.origin === origin && prev.stretch === stretch
				? prev
				: { left, origin, stretch },
		);
	}, [open, value.length]);

	// Keep the active row in view in a long list, without scrolling the page.
	const scrollerRef = useRef<HTMLDivElement>(null);
	useEffect(() => {
		const scroller = scrollerRef.current;
		if (status !== "options" || !scroller) return;
		const row = scroller.children[activeIndex] as HTMLElement | undefined;
		if (!row) return;
		if (row.offsetTop < scroller.scrollTop) {
			scroller.scrollTop = row.offsetTop - 4;
		} else if (
			row.offsetTop + row.offsetHeight >
			scroller.scrollTop + scroller.clientHeight
		) {
			scroller.scrollTop =
				row.offsetTop + row.offsetHeight - scroller.clientHeight + 4;
		}
	}, [activeIndex, status]);

	// Tell screen readers what the list shows when it opens or changes state.
	// Only the state matters; per-keystroke counts would be noisy.
	// biome-ignore lint/correctness/useExhaustiveDependencies: announce on state changes only
	useEffect(() => {
		if (status === "limit") {
			setAnnouncement(
				`You can mention up to ${maxMentions} ${maxMentions === 1 ? "person" : "people"}`,
			);
		} else if (status === "empty") {
			setAnnouncement("No matches");
		} else if (status === "options") {
			setAnnouncement(
				`${options.length} ${options.length === 1 ? "suggestion" : "suggestions"}`,
			);
		}
	}, [status]);

	const handleChange = (event: ChangeEvent<HTMLInputElement>) => {
		const next = event.target.value;
		const nextCaret = event.target.selectionStart ?? next.length;
		// Typing means the input has focus, even if no focus event reached us
		// (a programmatic focus in a background window, for example).
		setFocused(true);
		updateText(next, nextCaret);
		const nextTrigger = getTrigger(next, nextCaret);
		if (!nextTrigger) setDismissedAt(null);
		if (nextTrigger?.query !== trigger?.query) setActive(0);
	};

	const handleKeyDown = (event: KeyboardEvent<HTMLInputElement>) => {
		if (event.nativeEvent.isComposing) return;
		const input = event.currentTarget;

		if (
			event.key === "Backspace" &&
			input.selectionStart === 0 &&
			input.selectionEnd === 0
		) {
			const last = valueRef.current[valueRef.current.length - 1];
			if (last) {
				event.preventDefault();
				remove(last);
			}
			return;
		}

		if (!open) return;

		if (event.key === "Escape") {
			event.preventDefault();
			setDismissedAt(trigger?.start ?? null);
			return;
		}
		if (status !== "options") return;

		if (event.key === "ArrowDown" || event.key === "ArrowUp") {
			event.preventDefault();
			const step = event.key === "ArrowDown" ? 1 : -1;
			setActive((activeIndex + step + options.length) % options.length);
		} else if (event.key === "Enter" || event.key === "Tab") {
			const person = options[activeIndex];
			if (!person) return;
			event.preventDefault();
			select(person);
		}
	};

	// Clicking the control's padding or the gap between pills focuses the input.
	const handleControlMouseDown = (event: MouseEvent<HTMLDivElement>) => {
		if (disabled || event.target !== event.currentTarget) return;
		event.preventDefault();
		inputRef.current?.focus();
	};

	const renderLimit = () =>
		typeof limitMessage === "function"
			? limitMessage(maxMentions ?? 0)
			: (limitMessage ??
				`You can mention up to ${maxMentions} ${maxMentions === 1 ? "person" : "people"}.`);

	const renderEmpty = () => {
		if (typeof emptyMessage === "function") return emptyMessage(query);
		if (emptyMessage !== undefined) return emptyMessage;
		if (!query) return "Everyone is already mentioned.";
		return (
			<>
				No one matches{" "}
				<span className="font-medium text-foreground">“{query}”</span>
			</>
		);
	};

	return (
		<LazyMotion features={domAnimation} strict>
			<div
				ref={rootRef}
				data-slot="mention-field"
				data-disabled={disabled ? "" : undefined}
				className={cn("relative w-full", className)}
				{...props}
			>
				{name ? (
					<input
						type="hidden"
						name={name}
						value={value.map((person) => person.id).join(",")}
					/>
				) : null}
				<div
					data-slot="mention-field-control"
					onMouseDown={handleControlMouseDown}
					className={cn(
						"flex min-h-11 w-full cursor-text flex-wrap items-center gap-1.5 rounded-xl border border-input bg-background px-2 py-1.5 text-sm shadow-xs outline-none transition-[border-color,box-shadow] duration-150 focus-within:border-ring focus-within:ring-3 focus-within:ring-ring/50 dark:bg-input/30",
						disabled && "cursor-not-allowed opacity-60",
						controlClassName,
					)}
				>
					<AnimatePresence initial={false} mode="popLayout">
						{value.map((person) => (
							<m.span
								key={person.id}
								data-slot="mention-field-pill"
								layout={reducedMotion ? false : "position"}
								initial={
									reducedMotion ? { opacity: 0 } : { opacity: 0, scale: 0.8 }
								}
								animate={{ opacity: 1, scale: 1 }}
								exit={
									reducedMotion
										? { opacity: 0, transition: reducedFade }
										: { opacity: 0, scale: 0.8, transition: pillExit }
								}
								transition={reducedMotion ? reducedFade : pillSpring}
								className="inline-flex h-7 max-w-full shrink-0 items-center gap-1.5 rounded-full bg-secondary ps-0.5 pe-1 font-medium text-secondary-foreground"
							>
								<m.span
									className="inline-flex shrink-0"
									initial={false}
									animate={
										!reducedMotion && freshRef.current.has(person.id)
											? { scale: [1, 1.14, 1] }
											: undefined
									}
									transition={avatarPop}
								>
									<Avatar person={person} className="size-6" />
								</m.span>
								<span className="truncate">{person.name}</span>
								<button
									type="button"
									disabled={disabled}
									aria-label={`Remove ${person.name}`}
									data-slot="mention-field-remove"
									onClick={() => remove(person)}
									className="relative inline-flex size-5 shrink-0 cursor-pointer items-center justify-center rounded-full text-muted-foreground outline-none transition-[background-color,color,transform] duration-150 ease-out [-webkit-tap-highlight-color:transparent] after:absolute after:-inset-1 pointer-coarse:after:-inset-2 hover:bg-foreground/10 hover:text-foreground focus-visible:ring-2 focus-visible:ring-ring/60 active:scale-90 disabled:pointer-events-none"
								>
									<svg
										viewBox="0 0 16 16"
										fill="none"
										stroke="currentColor"
										strokeWidth="1.75"
										strokeLinecap="round"
										aria-hidden="true"
										className="size-3"
									>
										<path d="M4.5 4.5l7 7M11.5 4.5l-7 7" />
									</svg>
								</button>
							</m.span>
						))}
					</AnimatePresence>
					<m.input
						ref={inputRef}
						layout={reducedMotion ? false : "position"}
						transition={pillSpring}
						type="text"
						role="combobox"
						aria-label={
							ariaLabelledBy ? undefined : (ariaLabel ?? "Mention people")
						}
						aria-labelledby={ariaLabelledBy}
						aria-autocomplete="list"
						aria-expanded={open}
						aria-controls={open ? listId : undefined}
						aria-activedescendant={
							status === "options" ? optionId(activeIndex) : undefined
						}
						data-slot="mention-field-input"
						autoComplete="off"
						autoCorrect="off"
						spellCheck={false}
						disabled={disabled}
						value={text}
						placeholder={value.length === 0 ? placeholder : undefined}
						onChange={handleChange}
						onSelect={(event) =>
							setCaret(event.currentTarget.selectionStart ?? 0)
						}
						onKeyDown={handleKeyDown}
						onFocus={() => setFocused(true)}
						onBlur={() => setFocused(false)}
						className="h-7 min-w-[8ch] flex-1 bg-transparent px-1 pointer-coarse:text-base text-foreground outline-none placeholder:text-muted-foreground disabled:cursor-not-allowed"
					/>
				</div>

				<AnimatePresence>
					{open ? (
						<m.div
							key="list"
							ref={listRef}
							data-slot="mention-field-popover"
							initial={
								reducedMotion
									? { opacity: 0 }
									: { opacity: 0, scale: 0.96, y: -4 }
							}
							animate={{ opacity: 1, scale: 1, y: 0 }}
							exit={
								reducedMotion
									? { opacity: 0, transition: reducedFade }
									: { opacity: 0, scale: 0.98, y: -2, transition: listOut }
							}
							transition={reducedMotion ? reducedFade : listIn}
							style={{
								left: listPlacement.left,
								width: listPlacement.stretch ? "100%" : undefined,
								top: `calc(100% + ${LIST_GAP}px)`,
								transformOrigin: `${listPlacement.origin}px 0px`,
							}}
							className="absolute z-50 w-72 max-w-full overflow-hidden rounded-xl border border-border bg-popover text-popover-foreground shadow-black/5 shadow-lg dark:shadow-black/40"
						>
							<m.div
								layoutScroll
								ref={scrollerRef}
								id={listId}
								role="listbox"
								aria-label="People"
								className={cn(
									"max-h-60 overflow-y-auto overscroll-contain p-1",
									status !== "options" && "hidden",
								)}
							>
								{options.map((person, index) => {
									const isActive = index === activeIndex;
									return (
										<div
											key={person.id}
											id={optionId(index)}
											role="option"
											tabIndex={-1}
											aria-selected={isActive}
											data-slot="mention-field-option"
											data-active={isActive ? "" : undefined}
											onMouseDown={(event) => event.preventDefault()}
											onMouseMove={() => {
												if (!isActive) setActive(index);
											}}
											onClick={() => select(person)}
											className="relative flex pointer-coarse:min-h-10 cursor-pointer select-none items-center gap-2.5 rounded-lg px-2 py-1.5 text-sm outline-none"
										>
											{isActive ? (
												reducedMotion ? (
													<span className="absolute inset-0 rounded-lg bg-accent" />
												) : (
													<m.span
														layoutId={`${listId}-highlight`}
														transition={highlightSpring}
														className="absolute inset-0 rounded-lg bg-accent"
													/>
												)
											) : null}
											<Avatar person={person} className="relative size-7" />
											<span className="relative flex min-w-0 flex-col">
												<span className="truncate font-medium text-foreground leading-5">
													{person.name}
												</span>
												<span className="truncate text-muted-foreground text-xs leading-4">
													@{person.handle}
												</span>
											</span>
										</div>
									);
								})}
							</m.div>
							{status === "limit" || status === "empty" ? (
								<p
									data-slot="mention-field-message"
									className="px-3 py-3 text-muted-foreground text-sm"
								>
									{status === "limit" ? renderLimit() : renderEmpty()}
								</p>
							) : null}
						</m.div>
					) : null}
				</AnimatePresence>

				<span aria-live="polite" aria-atomic="true" className="sr-only">
					{announcement}
				</span>
			</div>
		</LazyMotion>
	);
}
