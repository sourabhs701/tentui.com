"use client";

import {
	AnimatePresence,
	animate,
	motion,
	useMotionValue,
	useReducedMotion,
	useTransform,
} from "motion/react";
import {
	type ChangeEvent,
	type ClipboardEvent,
	type FocusEvent,
	type KeyboardEvent,
	type PointerEvent,
	type ReactNode,
	useEffect,
	useId,
	useLayoutEffect,
	useMemo,
	useRef,
	useState,
} from "react";
import { useWebHaptics } from "web-haptics/react";

import { cn } from "@/lib/utils";

/** Rolls each digit and slides the currency; snappy, with almost no overshoot. */
const ROLL_SPRING = { type: "spring", stiffness: 400, damping: 38 } as const;
/** Seconds between neighbouring digits that change together, right to left. */
const ROLL_STAGGER = 0.015;
/** A new digit or separator rises this far, relative to its own height, as it fades in. */
const ENTER_RISE = "35%";
/** Digits a value can hold, fraction included, so it stays a safe integer. */
const MAX_DIGITS = 15;
/** Minimum ms between haptic ticks during a fast typing burst. */
const HAPTIC_THROTTLE_MS = 40;

// Hoisted and deduplicated by React, so many fields share one sheet. It
// outranks a global `::selection` color, which would paint the hidden text
// over the rolling digits, and tints the selection in the theme's own color.
const STYLES =
	"[data-slot=money-field-input]::selection{color:transparent;-webkit-text-fill-color:transparent;background:color-mix(in oklab,var(--selection,Highlight) 16%,transparent)}";

const sizes = {
	sm: { control: "text-sm", outline: "h-8 px-2.5", ghost: "px-1.5 py-0.5" },
	md: { control: "text-base", outline: "h-9 px-3", ghost: "px-2 py-1" },
	lg: { control: "text-xl", outline: "h-12 px-4", ghost: "px-2 py-1" },
	display: {
		control: "text-5xl font-semibold tracking-[-0.035em]",
		outline: "px-5 py-3",
		ghost: "px-3 py-1",
	},
} as const;

const variants = {
	outline:
		"rounded-md border border-input bg-transparent shadow-xs transition-[color,border-color,box-shadow] dark:bg-input/30 has-[input:focus-visible]:border-ring has-[input:focus-visible]:ring-3 has-[input:focus-visible]:ring-ring/50 data-invalid:border-destructive data-invalid:has-[input:focus-visible]:ring-destructive/20 dark:data-invalid:has-[input:focus-visible]:ring-destructive/40",
	ghost:
		"rounded-lg transition-[box-shadow] has-[input:focus-visible]:ring-3 has-[input:focus-visible]:ring-ring/50 data-invalid:has-[input:focus-visible]:ring-destructive/30",
} as const;

const alignments = {
	start: "justify-start",
	center: "justify-center",
	end: "justify-end",
} as const;

export interface MoneyFieldProps {
	/** Controlled amount in minor units, e.g. cents: `125000` is $1,250.00. */
	value?: number;
	/** Initial amount in minor units when uncontrolled. */
	defaultValue?: number;
	/** Called with the new amount, in minor units, as the user edits. */
	onValueChange?: (value: number) => void;
	/** ISO 4217 currency code. */
	currency?: string;
	/** Locale for separators, symbol placement, and parsing. */
	locale?: string;
	/** How the currency reads: `$`, `US$`, `USD`, or `US dollars`. */
	currencyDisplay?: "symbol" | "narrowSymbol" | "code" | "name";
	/** Decimal places; defaults to the currency's own (2 for USD, 0 for JPY). */
	fractionDigits?: number;
	/** Smallest valid amount, in minor units. Lower amounts are invalid on blur. */
	min?: number;
	/** Largest valid amount, in minor units. Higher amounts are invalid on blur. */
	max?: number;
	/** Visible label, associated with the input. */
	label?: ReactNode;
	/** Hint under the field. Defaults to the `min`/`max` range; `null` hides it. */
	description?: ReactNode;
	/** Replaces the default out-of-range message. */
	errorMessage?: ReactNode;
	/** Forces the invalid state, e.g. from form validation. */
	invalid?: boolean;
	/** Where the amount sits in the field; the currency slides to follow it. */
	align?: keyof typeof alignments;
	size?: keyof typeof sizes;
	variant?: keyof typeof variants;
	/** Tick a light haptic as digits change, on devices that support it. */
	haptics?: boolean;
	disabled?: boolean;
	readOnly?: boolean;
	required?: boolean;
	/** Submits the amount, in minor units, with a native form. */
	name?: string;
	id?: string;
	/** Accessible name when there is no visible `label`. */
	"aria-label"?: string;
	onBlur?: (event: FocusEvent<HTMLInputElement>) => void;
	className?: string;
}

interface MoneyFormat {
	prefix: string;
	suffix: string;
	group: string;
	decimal: string;
	fractionDigits: number;
	currencyName: string;
	/** Groups a string of integer digits, e.g. "1250000" → "1,250,000". */
	groupDigits: (digits: string) => string;
}

/** What the user has typed: integer digits and, once a decimal is typed, fraction digits. */
interface Draft {
	int: string;
	frac: string | null;
}

const NUMERIC_PARTS = new Set(["integer", "group", "decimal", "fraction"]);
const isDigit = (char: string | undefined) =>
	char !== undefined && char >= "0" && char <= "9";

function getMoneyFormat(
	locale: string,
	currency: string,
	currencyDisplay: MoneyFieldProps["currencyDisplay"],
	fractionDigits: number | undefined,
): MoneyFormat {
	const formatter = new Intl.NumberFormat(locale, {
		style: "currency",
		currency,
		currencyDisplay,
		numberingSystem: "latn",
		...(fractionDigits === undefined
			? null
			: {
					minimumFractionDigits: fractionDigits,
					maximumFractionDigits: fractionDigits,
				}),
	});
	const digits = formatter.resolvedOptions().maximumFractionDigits ?? 2;
	const parts = formatter.formatToParts(1234567.5);
	const first = parts.findIndex((part) => NUMERIC_PARTS.has(part.type));
	const last = parts.findLastIndex((part) => NUMERIC_PARTS.has(part.type));
	const join = (list: Intl.NumberFormatPart[]) =>
		list.map((part) => part.value).join("");
	// Zero-decimal currencies format without a decimal, so read it from a number.
	const decimal =
		new Intl.NumberFormat(locale, { minimumFractionDigits: 1 })
			.formatToParts(0.5)
			.find((part) => part.type === "decimal")?.value ?? ".";

	let currencyName = currency;
	try {
		currencyName =
			new Intl.DisplayNames([locale], { type: "currency" }).of(currency) ??
			currency;
	} catch {}

	return {
		prefix: join(parts.slice(0, first)),
		suffix: join(parts.slice(last + 1)),
		group: parts.find((part) => part.type === "group")?.value ?? "",
		decimal: parts.find((part) => part.type === "decimal")?.value ?? decimal,
		fractionDigits: digits,
		currencyName,
		groupDigits: (intDigits) =>
			join(
				formatter
					.formatToParts(Number(intDigits))
					.filter((part) => part.type === "integer" || part.type === "group"),
			),
	};
}

function toMinorUnits(value: number) {
	if (!Number.isFinite(value)) return 0;
	return Math.min(Math.max(Math.round(value), 0), 10 ** MAX_DIGITS - 1);
}

/** The full amount, fraction padded: 125000 → "1,250.00". */
function formatAmount(minor: number, format: MoneyFormat) {
	const { fractionDigits: digits, decimal } = format;
	const text = String(minor).padStart(digits + 1, "0");
	const int = digits ? text.slice(0, -digits) : text;
	return (
		format.groupDigits(int) + (digits ? decimal + text.slice(-digits) : "")
	);
}

function formatDraft({ int, frac }: Draft, format: MoneyFormat) {
	const grouped = int ? format.groupDigits(int) : "";
	return frac === null ? grouped : grouped + format.decimal + frac;
}

function draftToMinor({ int, frac }: Draft, digits: number) {
	return Number((int || "0") + (frac ?? "").padEnd(digits, "0"));
}

/**
 * Reads the input text after an edit back into a draft, and finds where the
 * caret belongs once the text is regrouped. Anything that is not a digit or
 * the first decimal separator is dropped.
 */
function parseEdit(text: string, caret: number, format: MoneyFormat) {
	const { decimal, fractionDigits: digits } = format;
	let int = "";
	let frac: string | null = null;
	let intBeforeCaret = 0;
	let fracBeforeCaret: number | null = null;

	for (let index = 0; index < text.length; index++) {
		const char = text[index];
		const beforeCaret = index < caret;
		if (isDigit(char)) {
			if (frac === null) {
				int += char;
				if (beforeCaret) intBeforeCaret++;
			} else if (frac.length < digits) {
				frac += char;
				if (beforeCaret) fracBeforeCaret = frac.length;
			}
		} else if (char === decimal && frac === null && digits > 0) {
			frac = "";
			if (beforeCaret) fracBeforeCaret = 0;
		}
	}

	// "007" reads as "7"; a lone "0" or "0.5" keeps one zero.
	const zeros = int.match(/^0+/)?.[0].length ?? 0;
	const strip = zeros === int.length ? Math.max(zeros - 1, 0) : zeros;
	int = int.slice(strip);
	intBeforeCaret = Math.max(intBeforeCaret - strip, 0);
	if (int === "" && frac !== null) {
		int = "0";
		// Sit after the zero, so the next digit replaces it rather than leading it.
		if (fracBeforeCaret === null) intBeforeCaret = 1;
	}

	const draft: Draft = { int, frac };
	const grouped = int ? format.groupDigits(int) : "";
	let position = grouped.length;
	if (fracBeforeCaret !== null) {
		position = grouped.length + decimal.length + fracBeforeCaret;
	} else {
		let seen = 0;
		position = 0;
		while (seen < intBeforeCaret && position < grouped.length) {
			if (isDigit(grouped[position])) seen++;
			position++;
		}
	}

	return {
		draft,
		caret: position,
		overflow: int.length + digits > MAX_DIGITS,
	};
}

/**
 * Pasted amounts come from anywhere, so the last `.` or `,` is read as the
 * decimal unless it repeats ("1,234,567") or is a foreign separator followed
 * by exactly three digits ("1,250" in en-US, "1.250" in de-DE). Extra
 * fraction digits are dropped rather than joined onto the amount.
 */
function normalizePaste(text: string, format: MoneyFormat) {
	const { decimal, fractionDigits: digits } = format;
	const clean = text.replace(/[^\d.,]/g, "");
	const split = Math.max(clean.lastIndexOf("."), clean.lastIndexOf(","));
	const whole = (part: string) => part.replace(/\D/g, "");
	if (split === -1) return whole(clean);
	const separator = clean[split];
	const tail = clean.slice(split + 1);
	const repeats = clean.indexOf(separator) !== split;
	const grouping = tail.length === 3 && separator !== decimal;
	if (repeats || grouping) return whole(clean);
	const int = whole(clean.slice(0, split));
	return digits > 0 ? int + decimal + tail.slice(0, digits) : int;
}

interface Token {
	key: string;
	char: string;
}

/**
 * Splits the amount into keyed characters. Digits are keyed by place value
 * (ones, tens… and each fraction slot) and separators by the place they sit
 * above, so typing a new leading digit, or a locale that only groups from
 * five digits, shifts no keys and only the digits that really changed roll.
 */
function tokenize(text: string, decimal: string): Token[] {
	const point = decimal ? text.indexOf(decimal) : -1;
	const intEnd = point === -1 ? text.length : point;
	const tokens: Token[] = [];
	let place = 0;
	for (let index = intEnd - 1; index >= 0; index--) {
		const char = text[index];
		if (isDigit(char)) tokens.push({ key: `i${place++}`, char });
		else tokens.push({ key: `g${place}`, char });
	}
	tokens.reverse();
	if (point !== -1) tokens.push({ key: "point", char: decimal });
	Array.from(text.slice(intEnd + decimal.length)).forEach((char, index) => {
		tokens.push({ key: `f${index}`, char });
	});
	return tokens;
}

/** Delays for digits that changed, staggered from the rightmost one. */
function rollDelays(previous: string, next: string, decimal: string) {
	const before = new Map(
		tokenize(previous, decimal).map((token) => [token.key, token.char]),
	);
	const delays: Record<string, number> = {};
	let rank = 0;
	for (const token of tokenize(next, decimal).reverse()) {
		if (!isDigit(token.char) || before.get(token.key) === token.char) continue;
		delays[token.key] = rank * ROLL_STAGGER;
		rank++;
	}
	return delays;
}

const DIGITS = ["0", "1", "2", "3", "4", "5", "6", "7", "8", "9"];

function RollingDigit({
	digit,
	delay,
	animated,
}: {
	digit: number;
	delay: number;
	animated: boolean;
}) {
	// Each digit is a 0–9 strip; one motion value per strip means a fast burst
	// retargets the roll in flight instead of queueing a roll per keystroke.
	const offset = useMotionValue(-digit * 10);
	const y = useTransform(offset, (value) => `${value}%`);
	const delayRef = useRef(delay);

	useLayoutEffect(() => {
		delayRef.current = delay;
	});

	useEffect(() => {
		const target = -digit * 10;
		if (!animated) {
			offset.jump(target);
			return;
		}
		const controls = animate(offset, target, {
			...ROLL_SPRING,
			delay: delayRef.current,
		});
		return () => controls.stop();
	}, [digit, animated, offset]);

	return (
		// A tighter line than the row, still centered on it, so the roll stays
		// inside the band of the digits instead of spilling above and below.
		<span className="relative inline-flex overflow-hidden leading-[1.1] [mask-image:linear-gradient(to_bottom,transparent,#000_12%,#000_88%,transparent)]">
			<span className="invisible">{digit}</span>
			<motion.span
				style={{ y }}
				className="absolute inset-x-0 top-0 flex flex-col items-center"
			>
				{DIGITS.map((char) => (
					<span key={char}>{char}</span>
				))}
			</motion.span>
		</span>
	);
}

export function MoneyField({
	value: valueProp,
	defaultValue = 0,
	onValueChange,
	currency = "USD",
	locale = "en-US",
	currencyDisplay = "symbol",
	fractionDigits,
	min: minProp = 0,
	max: maxProp = Number.POSITIVE_INFINITY,
	label,
	description,
	errorMessage,
	invalid: invalidProp = false,
	align = "start",
	size = "md",
	variant = "outline",
	haptics = true,
	disabled = false,
	readOnly = false,
	required = false,
	name,
	id,
	"aria-label": ariaLabel,
	onBlur,
	className,
}: MoneyFieldProps) {
	const format = useMemo(
		() => getMoneyFormat(locale, currency, currencyDisplay, fractionDigits),
		[locale, currency, currencyDisplay, fractionDigits],
	);

	const min = toMinorUnits(minProp);
	const max = Number.isFinite(maxProp) ? toMinorUnits(maxProp) : maxProp;

	const controlled = valueProp !== undefined;
	const [internalValue, setInternalValue] = useState(() =>
		toMinorUnits(defaultValue),
	);
	const value = toMinorUnits(controlled ? valueProp : internalValue);

	// A draft only lives while it still describes `value`; a new value from
	// outside (a reset, a preset) replaces it with the full amount.
	const [draft, setDraft] = useState<Draft | null>(null);
	const activeDraft =
		draft && draftToMinor(draft, format.fractionDigits) === value
			? draft
			: null;
	const inputText = activeDraft
		? formatDraft(activeDraft, format)
		: formatAmount(value, format);
	const empty = inputText === "";
	const shownText = empty ? formatAmount(0, format) : inputText;

	const [roll, setRoll] = useState({
		text: shownText,
		delays: {} as Record<string, number>,
	});
	if (roll.text !== shownText) {
		setRoll({
			text: shownText,
			delays: rollDelays(roll.text, shownText, format.decimal),
		});
	}

	const outOfRange = value < min || value > max;
	const [rangeErrorShown, setRangeErrorShown] = useState(false);
	const invalid = invalidProp || (rangeErrorShown && outOfRange);

	const reduceMotion = useReducedMotion() ?? false;
	const animated = !reduceMotion;
	const { trigger: haptic } = useWebHaptics();

	const generatedId = useId();
	const inputId = id ?? `${generatedId}-input`;
	const currencyId = `${generatedId}-currency`;
	const messageId = `${generatedId}-message`;
	const inputRef = useRef<HTMLInputElement>(null);
	const lastHapticRef = useRef(Number.NEGATIVE_INFINITY);
	const imeKeyRef = useRef(false);

	const withCurrency = (minor: number) =>
		format.prefix + formatAmount(minor, format) + format.suffix;
	const hasMax = Number.isFinite(max);
	const rangeError =
		errorMessage ??
		(value < min
			? `Enter at least ${withCurrency(min)}`
			: hasMax
				? `Enter at most ${withCurrency(max)}`
				: null);
	const rangeHint =
		min > 0 && hasMax
			? `Between ${withCurrency(min)} and ${withCurrency(max)}`
			: hasMax
				? `Up to ${withCurrency(max)}`
				: min > 0
					? `At least ${withCurrency(min)}`
					: null;
	const hint = description === undefined ? rangeHint : description;
	const message = invalid && outOfRange ? rangeError : hint;
	const inactive = disabled || readOnly;

	/** Writes the regrouped text straight to the input so the caret lands in one frame. */
	const commitEdit = (
		input: HTMLInputElement,
		text: string,
		caret: number,
		// Where the caret goes if the edit is refused; typing has already moved it one on.
		restore = Math.max((input.selectionStart ?? 1) - 1, 0),
	) => {
		const parsed = parseEdit(text, caret, format);
		if (parsed.overflow) {
			input.value = inputText;
			input.setSelectionRange(restore, restore);
			return;
		}
		const nextText = formatDraft(parsed.draft, format);
		input.value = nextText;
		input.setSelectionRange(parsed.caret, parsed.caret);
		setDraft(parsed.draft);

		const next = draftToMinor(parsed.draft, format.fractionDigits);
		if (next !== value) {
			if (!controlled) setInternalValue(next);
			onValueChange?.(next);
			const now = performance.now();
			if (haptics && now - lastHapticRef.current > HAPTIC_THROTTLE_MS) {
				lastHapticRef.current = now;
				void haptic("selection");
			}
		}
		// Errors appear on blur but clear as soon as the amount is back in range.
		if (next >= min && next <= max) setRangeErrorShown(false);
	};

	const handleChange = (event: ChangeEvent<HTMLInputElement>) => {
		const input = event.currentTarget;
		let text = input.value;
		let caret = input.selectionStart ?? text.length;
		// Virtual keyboards report keys as "Unidentified", so the `.` or `,` they
		// type becomes the decimal here; their decimal keypad may only offer
		// the system locale's separator, even when it groups in this locale.
		const { data, inputType } = event.nativeEvent as InputEvent;
		if (
			inputType === "insertText" &&
			(data === "." || data === ",") &&
			data !== format.decimal &&
			(data !== format.group || imeKeyRef.current) &&
			text[caret - 1] === data
		) {
			text = text.slice(0, caret - 1) + format.decimal + text.slice(caret);
			caret += format.decimal.length - 1;
		}
		commitEdit(input, text, caret);
	};

	const handleKeyDown = (event: KeyboardEvent<HTMLInputElement>) => {
		imeKeyRef.current =
			event.key === "Unidentified" || event.nativeEvent.keyCode === 229;
		if (inactive || event.metaKey || event.ctrlKey || event.altKey) return;
		const input = event.currentTarget;
		const text = input.value;
		const start = input.selectionStart ?? text.length;
		const end = input.selectionEnd ?? text.length;
		const point = format.fractionDigits > 0 ? text.indexOf(format.decimal) : -1;
		const key = event.key;

		// Either `.` or `,` types the decimal, unless it is this locale's group separator.
		if ((key === "." || key === ",") && key !== format.group) {
			event.preventDefault();
			if (format.fractionDigits === 0) return;
			const pointOutside = point !== -1 && (point < start || point >= end);
			if (pointOutside) {
				// A second decimal jumps to the fraction, like most amount fields.
				const after = point + format.decimal.length;
				input.setSelectionRange(after, after);
				return;
			}
			const typed = text.slice(0, start) + format.decimal + text.slice(end);
			commitEdit(input, typed, start + format.decimal.length, start);
			return;
		}

		if ((key !== "Backspace" && key !== "Delete") || start !== end) return;
		const fractionTyped = point !== -1 && /\d/.test(text.slice(point));
		const skippable = (index: number) =>
			!isDigit(text[index]) && !(index === point && !fractionTyped);
		// Deleting next to a group separator deletes the digit beyond it, and the
		// decimal steps aside rather than merging the fraction into the amount.
		if (key === "Backspace") {
			let index = start;
			while (index > 0 && skippable(index - 1)) index--;
			if (index === start) return;
			if (text[index] === format.decimal && index === point) {
				event.preventDefault();
			}
			input.setSelectionRange(index, index);
		} else {
			let index = start;
			while (index < text.length && skippable(index)) index++;
			if (index === start) return;
			if (index - 1 === point) event.preventDefault();
			input.setSelectionRange(index, index);
		}
	};

	const handlePaste = (event: ClipboardEvent<HTMLInputElement>) => {
		if (inactive) return;
		event.preventDefault();
		const input = event.currentTarget;
		const pasted = normalizePaste(event.clipboardData.getData("text"), format);
		const text = input.value;
		let start = input.selectionStart ?? text.length;
		let end = input.selectionEnd ?? text.length;
		const point = format.fractionDigits > 0 ? text.indexOf(format.decimal) : -1;
		// A pasted amount with its own decimal replaces the amount around it.
		if (
			pasted.includes(format.decimal) &&
			point !== -1 &&
			(point < start || point >= end)
		) {
			start = 0;
			end = text.length;
		}
		commitEdit(
			input,
			text.slice(0, start) + pasted + text.slice(end),
			start + pasted.length,
			input.selectionStart ?? text.length,
		);
	};

	const handleFocus = (event: FocusEvent<HTMLInputElement>) => {
		if (inactive || value !== 0) return;
		// A zero amount is selected so the first digit replaces it.
		const input = event.currentTarget;
		requestAnimationFrame(() => {
			if (document.activeElement === input) input.select();
		});
	};

	const handleBlur = (event: FocusEvent<HTMLInputElement>) => {
		setDraft(null);
		setRangeErrorShown(outOfRange);
		onBlur?.(event);
	};

	// A native form reset returns an uncontrolled field to its `defaultValue`.
	const defaultValueRef = useRef(defaultValue);
	useLayoutEffect(() => {
		defaultValueRef.current = defaultValue;
	});
	useEffect(() => {
		const form = inputRef.current?.form;
		if (!form || controlled) return;
		const reset = () => {
			setInternalValue(toMinorUnits(defaultValueRef.current));
			setDraft(null);
			setRangeErrorShown(false);
		};
		form.addEventListener("reset", reset);
		return () => form.removeEventListener("reset", reset);
	}, [controlled]);

	// Presses on the currency or padding focus the amount, caret at the end.
	const handleControlPointerDown = (event: PointerEvent<HTMLDivElement>) => {
		const input = inputRef.current;
		if (disabled || !input || event.target === input) return;
		event.preventDefault();
		input.focus();
		input.setSelectionRange(input.value.length, input.value.length);
	};

	const sizeStyle = sizes[size];
	const layout = animated ? "position" : false;
	const layoutKey = `${shownText}|${format.prefix}|${format.suffix}`;
	const describedBy = [currencyId, message ? messageId : null]
		.filter(Boolean)
		.join(" ");

	return (
		<div
			data-slot="money-field"
			data-invalid={invalid || undefined}
			data-disabled={disabled || undefined}
			className={cn("flex w-full min-w-0 flex-col gap-2", className)}
		>
			<style href="tentui-money-field" precedence="default">
				{STYLES}
			</style>
			{label ? (
				<label
					htmlFor={inputId}
					data-slot="money-field-label"
					className="w-fit select-none font-medium text-foreground text-sm leading-none"
				>
					{label}
				</label>
			) : null}
			<div
				data-slot="money-field-control"
				data-invalid={invalid || undefined}
				onPointerDown={handleControlPointerDown}
				className={cn(
					"relative flex w-full min-w-0 items-center overflow-hidden",
					disabled
						? "cursor-not-allowed opacity-50"
						: readOnly
							? "cursor-default"
							: "cursor-text",
					alignments[align],
					sizeStyle.control,
					sizeStyle[variant],
					variants[variant],
				)}
			>
				<motion.div
					layout={layout}
					layoutDependency={layoutKey}
					transition={{ layout: ROLL_SPRING }}
					className="flex min-w-0 items-center whitespace-pre leading-[1.4]"
				>
					{format.prefix ? (
						<span
							aria-hidden
							data-slot="money-field-prefix"
							className="text-muted-foreground"
						>
							{format.prefix}
						</span>
					) : null}
					<span data-slot="money-field-amount" className="relative flex">
						<span
							aria-hidden
							className={cn(
								"flex items-center tabular-nums [font-kerning:none]",
								empty ? "text-muted-foreground/60" : "text-foreground",
							)}
						>
							<AnimatePresence initial={false}>
								{tokenize(shownText, format.decimal).map((token) => (
									<motion.span
										key={`${token.key}${isDigit(token.char) ? "" : token.char}`}
										initial={animated ? { opacity: 0, y: ENTER_RISE } : false}
										animate={{ opacity: 1, y: 0 }}
										transition={ROLL_SPRING}
										className="inline-flex items-center"
									>
										{isDigit(token.char) ? (
											<RollingDigit
												digit={Number(token.char)}
												delay={roll.delays[token.key] ?? 0}
												animated={animated}
											/>
										) : (
											token.char
										)}
									</motion.span>
								))}
							</AnimatePresence>
						</span>
						<input
							ref={inputRef}
							id={inputId}
							data-slot="money-field-input"
							type="text"
							inputMode={format.fractionDigits > 0 ? "decimal" : "numeric"}
							autoComplete="transaction-amount"
							autoCorrect="off"
							spellCheck={false}
							enterKeyHint="done"
							aria-label={label ? undefined : ariaLabel}
							aria-describedby={describedBy}
							aria-invalid={invalid || undefined}
							aria-required={required || undefined}
							required={required}
							disabled={disabled}
							readOnly={readOnly}
							value={inputText}
							onChange={handleChange}
							onKeyDown={handleKeyDown}
							onPaste={handlePaste}
							onFocus={handleFocus}
							onBlur={handleBlur}
							// The text is invisible: the rolling digits beneath draw it, and
							// the native caret and selection line up with them exactly.
							className="absolute inset-y-0 left-0 w-[calc(100%+1em)] min-w-0 bg-transparent p-0 text-transparent tabular-nums caret-foreground outline-none [font-kerning:none] disabled:cursor-not-allowed"
						/>
					</span>
					{format.suffix ? (
						<motion.span
							aria-hidden
							data-slot="money-field-suffix"
							layout={layout}
							layoutDependency={layoutKey}
							transition={{ layout: ROLL_SPRING }}
							className="text-muted-foreground"
						>
							{format.suffix}
						</motion.span>
					) : null}
				</motion.div>
			</div>
			{message ? (
				<p
					id={messageId}
					data-slot="money-field-message"
					className={cn(
						"text-xs",
						invalid && outOfRange
							? "text-destructive"
							: "text-muted-foreground",
					)}
				>
					{message}
				</p>
			) : null}
			<span id={currencyId} className="sr-only">
				{format.currencyName}
			</span>
			<span aria-live="polite" className="sr-only">
				{invalid && outOfRange ? rangeError : null}
			</span>
			{name ? (
				<input type="hidden" name={name} value={value} disabled={disabled} />
			) : null}
		</div>
	);
}

export default MoneyField;
