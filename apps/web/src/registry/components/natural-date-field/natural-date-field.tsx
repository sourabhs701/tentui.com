"use client";

import { useTiks } from "@rexa-developer/tiks/react";
import { CalendarClock, X } from "lucide-react";
import {
	AnimatePresence,
	motion,
	type Transition,
	useAnimate,
	useReducedMotion,
	useReducedMotionConfig,
} from "motion/react";
import {
	type ChangeEvent,
	type FocusEvent,
	type KeyboardEvent,
	type ReactNode,
	type Ref,
	useEffect,
	useId,
	useImperativeHandle,
	useLayoutEffect,
	useMemo,
	useRef,
	useState,
	useSyncExternalStore,
} from "react";
import { useWebHaptics } from "web-haptics/react";

import { cn } from "@/lib/utils";

/* -------------------------------------------------------------------------------------------------
 * Parsing
 * -----------------------------------------------------------------------------------------------*/

/** A date read from a phrase. Date-only phrases resolve to midnight in the time zone. */
export interface ParsedNaturalDate {
	date: Date;
	/** `false` for date-only phrases ("tomorrow", "Dec 25"), which resolve to 00:00. */
	hasTime: boolean;
}

export interface ParseNaturalDateOptions {
	/** "Now" for relative phrases. Defaults to the current time. */
	referenceDate?: Date;
	/** IANA time zone the phrase is read in. Defaults to the runtime's zone. */
	timeZone?: string;
	/** Decides whether `3/4` is March 4 (`en-US`) or 3 April (`en-GB`). Defaults to `en-US`. */
	locale?: string;
}

interface Civil {
	year: number;
	month: number;
	day: number;
}

interface Clock {
	hour: number;
	minute: number;
}

const WEEKDAYS = [
	"sunday",
	"monday",
	"tuesday",
	"wednesday",
	"thursday",
	"friday",
	"saturday",
];
const WEEKDAY_PATTERN =
	"(sun|mon|tue|tues|wed|weds|thu|thur|thurs|fri|sat)(?:day|nesday|rsday|urday|sday)?";
const MONTHS = [
	"jan",
	"feb",
	"mar",
	"apr",
	"may",
	"jun",
	"jul",
	"aug",
	"sep",
	"oct",
	"nov",
	"dec",
];
const MONTH_PATTERN =
	"(jan|feb|mar|apr|may|jun|jul|aug|sep|sept|oct|nov|dec)(?:uary|ruary|ch|il|e|y|ust|ember|tember|ober)?";
const COUNT_WORDS: Record<string, number> = {
	a: 1,
	an: 1,
	one: 1,
	two: 2,
	three: 3,
	four: 4,
	five: 5,
	six: 6,
	seven: 7,
	eight: 8,
	nine: 9,
	ten: 10,
	eleven: 11,
	twelve: 12,
	"a couple": 2,
	"a couple of": 2,
	"a few": 3,
};
const COUNT_PATTERN =
	"(\\d+|a couple of|a couple|a few|an|a|one|two|three|four|five|six|seven|eight|nine|ten|eleven|twelve)";
const UNIT_PATTERN =
	"(minutes?|mins?|m|hours?|hrs?|h|days?|d|weeks?|wks?|w|months?|mos?|years?|yrs?|y)";
/** Hours that parts of the day resolve to. */
const DAY_PARTS: Record<string, number> = {
	morning: 9,
	afternoon: 15,
	evening: 18,
	night: 20,
	tonight: 20,
};

const formatterCache = new Map<string, Intl.DateTimeFormat>();
function getFormatter(locale: string, options: Intl.DateTimeFormatOptions) {
	const key = locale + JSON.stringify(options);
	let formatter = formatterCache.get(key);
	if (!formatter) {
		formatter = new Intl.DateTimeFormat(locale, options);
		formatterCache.set(key, formatter);
	}
	return formatter;
}

/** Wall-clock parts of an instant in a time zone. */
function zoned(date: Date, timeZone: string) {
	const parts = getFormatter("en-US", {
		timeZone,
		hourCycle: "h23",
		year: "numeric",
		month: "numeric",
		day: "numeric",
		hour: "numeric",
		minute: "numeric",
		second: "numeric",
	}).formatToParts(date);
	const read = (type: Intl.DateTimeFormatPartTypes) =>
		Number(parts.find((part) => part.type === type)?.value ?? 0);
	return {
		year: read("year"),
		month: read("month"),
		day: read("day"),
		hour: read("hour") % 24,
		minute: read("minute"),
		second: read("second"),
	};
}

/** Milliseconds the zone is ahead of UTC at an instant. */
function zoneOffset(date: Date, timeZone: string) {
	const wall = zoned(date, timeZone);
	const asUtc = Date.UTC(
		wall.year,
		wall.month - 1,
		wall.day,
		wall.hour,
		wall.minute,
		wall.second,
	);
	return asUtc - Math.floor(date.getTime() / 1000) * 1000;
}

/** The instant a wall-clock date and time names in a zone, across DST changes. */
function fromZoned(civil: Civil, clock: Clock, timeZone: string) {
	const wall = Date.UTC(
		civil.year,
		civil.month - 1,
		civil.day,
		clock.hour,
		clock.minute,
	);
	const guess = wall - zoneOffset(new Date(wall), timeZone);
	return new Date(wall - zoneOffset(new Date(guess), timeZone));
}

function addDays(civil: Civil, days: number): Civil {
	const date = new Date(
		Date.UTC(civil.year, civil.month - 1, civil.day + days),
	);
	return {
		year: date.getUTCFullYear(),
		month: date.getUTCMonth() + 1,
		day: date.getUTCDate(),
	};
}

function daysInMonth(year: number, month: number) {
	return new Date(Date.UTC(year, month, 0)).getUTCDate();
}

/** Adds months, clamping the day: Jan 31 + 1 month is Feb 28 (or 29). */
function addMonths(civil: Civil, months: number): Civil {
	const index = civil.year * 12 + civil.month - 1 + months;
	const year = Math.floor(index / 12);
	const month = (index % 12) + 1;
	return { year, month, day: Math.min(civil.day, daysInMonth(year, month)) };
}

function weekdayOf(civil: Civil) {
	return new Date(Date.UTC(civil.year, civil.month - 1, civil.day)).getUTCDay();
}

function compareCivil(a: Civil, b: Civil) {
	return a.year - b.year || a.month - b.month || a.day - b.day;
}

function dayIndex(civil: Civil) {
	return Date.UTC(civil.year, civil.month - 1, civil.day) / 86_400_000;
}

function isValidCivil({ year, month, day }: Civil) {
	return (
		year >= 1 &&
		year <= 9999 &&
		month >= 1 &&
		month <= 12 &&
		day >= 1 &&
		day <= daysInMonth(year, month)
	);
}

function toCount(word: string) {
	return /^\d+$/.test(word) ? Number(word) : (COUNT_WORDS[word] ?? Number.NaN);
}

function toWeekday(word: string) {
	return WEEKDAYS.findIndex((name) => name.startsWith(word.slice(0, 3)));
}

function toMonth(word: string) {
	return MONTHS.indexOf(word.slice(0, 3)) + 1;
}

function toYear(text: string | undefined, fallback: number) {
	if (!text) return fallback;
	const year = Number(text);
	return text.length === 2 ? 2000 + year : year;
}

/** Whether a locale writes numeric dates day-first (`25/12`) or month-first (`12/25`). */
function isDayFirst(locale: string) {
	try {
		const parts = getFormatter(locale, {
			day: "numeric",
			month: "numeric",
		}).formatToParts(new Date(Date.UTC(2000, 10, 22, 12)));
		const types = parts.map((part) => part.type);
		return types.indexOf("day") < types.indexOf("month");
	} catch {
		return false;
	}
}

/** Pulls one time expression out of the phrase. */
function extractTime(
	text: string,
): { clock: Clock | null; rest: string } | null {
	const matchers: [RegExp, (match: RegExpMatchArray) => Clock | null][] = [
		[
			/\b(?:at\s+)?(\d{1,2})(?::(\d{2}))?\s*(am|pm|a\.m\.?|p\.m\.?)(?=\s|$)/,
			(match) => {
				const hour = Number(match[1]);
				const minute = Number(match[2] ?? 0);
				if (hour < 1 || hour > 12 || minute > 59) return null;
				const pm = match[3].startsWith("p");
				return { hour: (hour % 12) + (pm ? 12 : 0), minute };
			},
		],
		[
			/\b(?:at\s+)?(\d{1,2}):(\d{2})\b/,
			(match) => {
				const hour = Number(match[1]);
				const minute = Number(match[2]);
				if (hour > 23 || minute > 59) return null;
				return { hour, minute };
			},
		],
		[
			/\b(?:at\s+)?(noon|midday|midnight)\b/,
			(match) => ({ hour: match[1] === "midnight" ? 0 : 12, minute: 0 }),
		],
		[
			// "at 3" reads as 3 PM: 1 to 7 o'clock is afternoon or evening in
			// everyday speech; 8 to 12 stay as written.
			/\bat\s+(\d{1,2})\b/,
			(match) => {
				const hour = Number(match[1]);
				if (hour > 23) return null;
				return { hour: hour >= 1 && hour <= 7 ? hour + 12 : hour, minute: 0 };
			},
		],
		[
			/\b(?:(?:in\s+)?the\s+|this\s+)?(morning|afternoon|evening|night)\b/,
			(match) => ({ hour: DAY_PARTS[match[1]] ?? 9, minute: 0 }),
		],
	];
	for (const [pattern, read] of matchers) {
		const match = text.match(pattern);
		if (!match || match.index === undefined) continue;
		const clock = read(match);
		if (!clock) return null;
		const rest = (
			text.slice(0, match.index) +
			" " +
			text.slice(match.index + match[0].length)
		)
			.replace(/\s+/g, " ")
			.trim();
		return { clock, rest };
	}
	return { clock: null, rest: text };
}

type DatePart =
	| { kind: "day"; civil: Civil; clock?: Clock }
	| { kind: "instant"; date: Date }
	| { kind: "none" };

/** Reads the date part of a phrase, after the time has been taken out. */
function readDate(
	text: string,
	now: Date,
	today: Civil,
	dayFirst: boolean,
): DatePart | null {
	const rest = text
		.replace(/^(?:on|by|for|at)\s+/, "")
		.replace(/\s+(?:at|on)$/, "")
		.trim();
	if (rest === "") return { kind: "none" };
	const day = (civil: Civil, clock?: Clock): DatePart | null =>
		isValidCivil(civil) ? { kind: "day", civil, clock } : null;

	if (/^(?:right\s+)?now$/.test(rest)) return { kind: "instant", date: now };
	if (rest === "today") return day(today);
	if (rest === "tonight")
		return day(today, { hour: DAY_PARTS.tonight, minute: 0 });
	if (/^(?:tomorrow|tmrw|tmr|tomorow|tommorow|tommorrow)$/.test(rest))
		return day(addDays(today, 1));
	if (rest === "yesterday") return day(addDays(today, -1));
	if (/^(?:the\s+)?day\s+after\s+tomorrow$/.test(rest))
		return day(addDays(today, 2));
	if (/^(?:the\s+)?day\s+before\s+yesterday$/.test(rest))
		return day(addDays(today, -2));

	let match = rest.match(/^(?:in|after)\s+half\s+an?\s+hour$/);
	if (match)
		return { kind: "instant", date: new Date(now.getTime() + 30 * 60_000) };

	match =
		rest.match(
			new RegExp(`^(?:in|after)\\s+${COUNT_PATTERN}\\s*${UNIT_PATTERN}$`),
		) ??
		rest.match(
			new RegExp(
				`^${COUNT_PATTERN}\\s*${UNIT_PATTERN}\\s+(?:from\\s+now|from\\s+today|later)$`,
			),
		);
	const ago = rest.match(
		new RegExp(`^${COUNT_PATTERN}\\s*${UNIT_PATTERN}\\s+ago$`),
	);
	const offset = match ?? ago;
	if (offset) {
		const count = toCount(offset[1]) * (ago ? -1 : 1);
		const unit = offset[2];
		// Single-letter units only follow digits ("2h"), never words ("a m").
		if (
			!Number.isFinite(count) ||
			(unit.length === 1 && !/^\d/.test(offset[1]))
		)
			return null;
		if (/^(?:m|mins?|minutes?)$/.test(unit))
			return {
				kind: "instant",
				date: new Date(now.getTime() + count * 60_000),
			};
		if (/^(?:h|hrs?|hours?)$/.test(unit))
			return {
				kind: "instant",
				date: new Date(now.getTime() + count * 3_600_000),
			};
		if (/^(?:d|days?)$/.test(unit)) return day(addDays(today, count));
		if (/^(?:w|wks?|weeks?)$/.test(unit)) return day(addDays(today, count * 7));
		if (/^(?:mos?|months?)$/.test(unit)) return day(addMonths(today, count));
		return day(addMonths(today, count * 12));
	}

	match = rest.match(/^(this|next|last)\s+(week|month|year)$/);
	if (match) {
		const step = match[1] === "next" ? 1 : match[1] === "last" ? -1 : 0;
		if (match[2] === "week") return day(addDays(today, step * 7));
		if (match[2] === "month") return day(addMonths(today, step));
		return day(addMonths(today, step * 12));
	}

	match = rest.match(/^(?:(this|next)\s+)?weekend$/);
	if (match) {
		const ahead = (6 - weekdayOf(today) + 7) % 7;
		// A Sunday's "this weekend" is today; Saturday's is today too.
		const thisWeekend = weekdayOf(today) === 0 ? 0 : ahead;
		return day(addDays(today, thisWeekend + (match[1] === "next" ? 7 : 0)));
	}

	match = rest.match(
		/^end\s+of\s+(?:the\s+)?(?:(this|next)\s+)?(week|month|year)$/,
	);
	if (match) {
		const next = match[1] === "next";
		if (match[2] === "week") {
			// The working week ends on Friday; today counts.
			const ahead = (5 - weekdayOf(today) + 7) % 7;
			return day(addDays(today, ahead + (next ? 7 : 0)));
		}
		if (match[2] === "month") {
			const month = addMonths({ ...today, day: 1 }, next ? 1 : 0);
			return day({ ...month, day: daysInMonth(month.year, month.month) });
		}
		return day({ year: today.year + (next ? 1 : 0), month: 12, day: 31 });
	}

	match = rest.match(
		new RegExp(`^(?:(this|next|last|coming)\\s+)?${WEEKDAY_PATTERN}$`),
	);
	if (match) {
		const target = toWeekday(match[2]);
		const current = weekdayOf(today);
		if (match[1] === "last") {
			// The most recent one before today.
			return day(addDays(today, -(((current - target + 6) % 7) + 1)));
		}
		if (match[1] === "this") {
			// This week's, so "this Friday" on a Friday is today.
			return day(addDays(today, (target - current + 7) % 7));
		}
		// Bare, "next" and "coming": the first one after today, never today
		// itself, so "Friday" said on a Friday means a week from now.
		return day(addDays(today, ((target - current + 6) % 7) + 1));
	}

	// "Dec 25", "Tue December 22nd 2026"
	match = rest.match(
		new RegExp(
			`^(?:${WEEKDAY_PATTERN}\\s+)?${MONTH_PATTERN}\\.?\\s+(\\d{1,2})(?:st|nd|rd|th)?(?:\\s+(\\d{4}))?$`,
		),
	);
	// "25 Dec", "the 25th of December 2026"
	const dayMonth = rest.match(
		new RegExp(
			`^(?:${WEEKDAY_PATTERN}\\s+)?(?:the\\s+)?(\\d{1,2})(?:st|nd|rd|th)?(?:\\s+of)?\\s+${MONTH_PATTERN}\\.?(?:\\s+(\\d{4}))?$`,
		),
	);
	if (match || dayMonth) {
		const month = match ? toMonth(match[2]) : toMonth(dayMonth?.[3] ?? "");
		const date = Number(match ? match[3] : dayMonth?.[2]);
		const yearText = match ? match[4] : dayMonth?.[4];
		const civil = { year: toYear(yearText, today.year), month, day: date };
		// Without a year, the next one: Jan 5 said in December is next January.
		if (!yearText && compareCivil(civil, today) < 0) civil.year += 1;
		return day(civil);
	}

	// "the 25th": this month's, or next month's once it has passed.
	match = rest.match(
		/^the\s+(\d{1,2})(?:st|nd|rd|th)$|^(\d{1,2})(?:st|nd|rd|th)$/,
	);
	if (match) {
		const date = Number(match[1] ?? match[2]);
		let civil = { ...today, day: date };
		if (date < today.day)
			civil = { ...addMonths({ ...today, day: 1 }, 1), day: date };
		return day(civil);
	}

	match = rest.match(/^(\d{4})-(\d{1,2})-(\d{1,2})$/);
	if (match)
		return day({
			year: Number(match[1]),
			month: Number(match[2]),
			day: Number(match[3]),
		});

	match = rest.match(/^(\d{1,2})[/.](\d{1,2})(?:[/.](\d{4}|\d{2}))?$/);
	if (match) {
		const first = Number(match[1]);
		const second = Number(match[2]);
		const civil = {
			year: toYear(match[3], today.year),
			month: dayFirst ? second : first,
			day: dayFirst ? first : second,
		};
		if (!match[3] && compareCivil(civil, today) < 0) civil.year += 1;
		return day(civil);
	}

	return null;
}

/**
 * Reads an English date phrase like "next Tuesday 3pm", "in 2 weeks", "Dec 25"
 * or "tomorrow morning" in a time zone. Returns `null` when any part of the
 * phrase isn't understood, so typos never resolve to a surprising date.
 */
export function parseNaturalDate(
	text: string,
	{
		referenceDate,
		timeZone = Intl.DateTimeFormat().resolvedOptions().timeZone,
		locale = "en-US",
	}: ParseNaturalDateOptions = {},
): ParsedNaturalDate | null {
	const normalized = text
		.toLowerCase()
		.replace(/[,\u00a0]/g, " ")
		.replace(/\s+/g, " ")
		.replace(/[.!?]+$/, "")
		.trim();
	if (!normalized) return null;
	const now = referenceDate ?? new Date();
	if (Number.isNaN(now.getTime())) return null;
	const wall = zoned(now, timeZone);
	const today = { year: wall.year, month: wall.month, day: wall.day };

	const time = extractTime(normalized);
	if (!time) return null;
	const part = readDate(time.rest, now, today, isDayFirst(locale));
	if (!part) return null;

	if (part.kind === "instant") {
		// "in 2 hours at 3pm" names two different times.
		return time.clock ? null : { date: part.date, hasTime: true };
	}
	if (part.kind === "none") {
		if (!time.clock) return null;
		// A time on its own is the next time the clock shows it.
		let date = fromZoned(today, time.clock, timeZone);
		if (date.getTime() < now.getTime())
			date = fromZoned(addDays(today, 1), time.clock, timeZone);
		return { date, hasTime: true };
	}
	const clock = time.clock ?? part.clock;
	return {
		date: fromZoned(part.civil, clock ?? { hour: 0, minute: 0 }, timeZone),
		hasTime: Boolean(clock),
	};
}

/**
 * Writes a date as a phrase the parser reads back, for values set from
 * outside: "Tue Dec 22 2026 3:00 pm", or "Tue 22 Dec 2026 15:00" for
 * day-first, 24-hour locales.
 */
function toPhrase(date: Date, timeZone: string, locale: string) {
	const wall = zoned(date, timeZone);
	const civil = { year: wall.year, month: wall.month, day: wall.day };
	const weekday = WEEKDAYS[weekdayOf(civil)] ?? "";
	const month = MONTHS[wall.month - 1] ?? "";
	const cap = (word: string) => word.charAt(0).toUpperCase() + word.slice(1, 3);
	const datePart = isDayFirst(locale)
		? `${cap(weekday)} ${wall.day} ${cap(month)} ${wall.year}`
		: `${cap(weekday)} ${cap(month)} ${wall.day} ${wall.year}`;
	if (wall.hour === 0 && wall.minute === 0) return datePart;
	const minute = String(wall.minute).padStart(2, "0");
	let h12 = true;
	try {
		h12 = Boolean(
			getFormatter(locale, { hour: "numeric" }).resolvedOptions().hour12,
		);
	} catch {}
	const clock = h12
		? `${wall.hour % 12 || 12}:${minute} ${wall.hour < 12 ? "am" : "pm"}`
		: `${String(wall.hour).padStart(2, "0")}:${minute}`;
	return `${datePart} ${clock}`;
}

/* -------------------------------------------------------------------------------------------------
 * Formatting
 * -----------------------------------------------------------------------------------------------*/

interface ChipParts {
	weekday: string;
	date: string;
	time: string | null;
	zone: string | null;
	relative: string;
	/** The whole result as a sentence, for screen readers. */
	spoken: string;
}

function formatChip(
	result: ParsedNaturalDate,
	now: Date,
	timeZone: string,
	locale: string,
	showZone: boolean,
): ChipParts {
	const { date, hasTime } = result;
	const wall = zoned(date, timeZone);
	const nowWall = zoned(now, timeZone);
	const showYear = wall.year !== nowWall.year;
	const format = (options: Intl.DateTimeFormatOptions) =>
		getFormatter(locale, { timeZone, ...options }).format(date);
	const zone = showZone
		? (getFormatter(locale, { timeZone, timeZoneName: "short" })
				.formatToParts(date)
				.find((part) => part.type === "timeZoneName")?.value ?? null)
		: null;

	const relativeFormat = new Intl.RelativeTimeFormat(locale, {
		numeric: "auto",
	});
	const days = dayIndex(wall) - dayIndex(nowWall);
	let relative: string;
	if (hasTime && days === 0) {
		const minutes = Math.round((date.getTime() - now.getTime()) / 60_000);
		relative =
			Math.abs(minutes) < 60
				? relativeFormat.format(minutes, "minute")
				: relativeFormat.format(Math.round(minutes / 60), "hour");
	} else if (Math.abs(days) < 14) {
		relative = relativeFormat.format(days, "day");
	} else if (Math.abs(days) < 60) {
		relative = relativeFormat.format(Math.round(days / 7), "week");
	} else {
		relative = relativeFormat.format(Math.round(days / 30.44), "month");
	}

	return {
		weekday: format({ weekday: "long" }),
		date: format({
			day: "numeric",
			month: "short",
			year: showYear ? "numeric" : undefined,
		}),
		time: hasTime ? format({ hour: "numeric", minute: "2-digit" }) : null,
		zone,
		relative,
		spoken: format({
			weekday: "long",
			day: "numeric",
			month: "long",
			year: showYear ? "numeric" : undefined,
			hour: hasTime ? "numeric" : undefined,
			minute: hasTime ? "2-digit" : undefined,
			timeZoneName: hasTime && showZone ? "short" : undefined,
		}),
	};
}

function formatBound(date: Date, timeZone: string, locale: string) {
	return getFormatter(locale, {
		timeZone,
		day: "numeric",
		month: "short",
		year: "numeric",
	}).format(date);
}

/** Whether one phrase is the other mid-edit: one extends or trims the other. */
function isEditOf(draft: string, phrase: string) {
	const a = draft.trim().toLowerCase();
	const b = phrase.trim().toLowerCase();
	return a.startsWith(b) || b.startsWith(a);
}

/** Whether a result falls outside the bounds. Date-only results compare by calendar day. */
function rangeIssue(
	result: ParsedNaturalDate,
	timeZone: string,
	minDate: Date | undefined,
	maxDate: Date | undefined,
): "min" | "max" | null {
	const compare = (bound: Date) => {
		if (result.hasTime) return result.date.getTime() - bound.getTime();
		return (
			dayIndex(zoned(result.date, timeZone)) - dayIndex(zoned(bound, timeZone))
		);
	};
	if (minDate && compare(minDate) < 0) return "min";
	if (maxDate && compare(maxDate) > 0) return "max";
	return null;
}

/* -------------------------------------------------------------------------------------------------
 * Component
 * -----------------------------------------------------------------------------------------------*/

/** The chip's pop-in, and the width it springs to as the phrase changes. */
const CHIP_SPRING = { type: "spring", stiffness: 400, damping: 30 } as const;
/** A changed part of the chip rolls up into place. */
const SEGMENT_SPRING = {
	type: "spring",
	stiffness: 500,
	damping: 38,
	mass: 0.8,
} as const;
const REDUCED_FADE: Transition = { duration: 0.12, ease: "easeOut" };
/** Ms before a new parse is announced, so typing doesn't flood the reader. */
const ANNOUNCE_DELAY = 400;
const SHAKE_KEYFRAMES = [0, -6, 6, -4, 4, -2, 0];

const subscribeNothing = () => () => {};
/** `false` on the server and during hydration, `true` after, so dates render client-side only. */
function useHydrated() {
	return useSyncExternalStore(
		subscribeNothing,
		() => true,
		() => false,
	);
}

export interface NaturalDateFieldDetails {
	/** The phrase the user committed, or the generated phrase for a cleared value. */
	text: string;
	/** `false` when the phrase named a day but no time. */
	hasTime: boolean;
}

export interface NaturalDateFieldHandle {
	/** Moves focus to the input. */
	focus: () => void;
	/**
	 * Puts a phrase in the field, as if typed. With `commit: true` it is also
	 * committed (when valid), like pressing Enter, without sound or haptics.
	 */
	setPhrase: (phrase: string, options?: { commit?: boolean }) => void;
}

export interface NaturalDateFieldProps {
	/** Imperative handle for suggestion buttons and tests. */
	ref?: Ref<NaturalDateFieldHandle>;
	/** Controlled value. `null` means empty. */
	value?: Date | null;
	/** Initial value when uncontrolled. */
	defaultValue?: Date | null;
	/** Called when a phrase is committed (Enter or blur) or the field is cleared. Never called with an invalid date. */
	onValueChange?: (date: Date | null, details: NaturalDateFieldDetails) => void;
	/** IANA time zone phrases are read in, e.g. `"Europe/London"`. Defaults to the user's zone. */
	timeZone?: string;
	/** BCP 47 locale for the chip's formatting and numeric dates (`3/4`). Phrases are English. */
	locale?: string;
	/** Earliest valid date. Date-only phrases compare by calendar day, so `new Date()` still allows "today". */
	minDate?: Date;
	/** Latest valid date, compared like `minDate`. */
	maxDate?: Date;
	/** "Now" for relative phrases. Defaults to the time of each keystroke; set it for tests and stories. */
	referenceDate?: Date;
	/** Visible label, associated with the input. */
	label?: ReactNode;
	/** Hint shown under the field while there is no date. `null` hides it. */
	description?: ReactNode;
	/** Replaces the message shown when a phrase can't be read on commit. */
	errorMessage?: ReactNode;
	/** Forces the invalid state, e.g. from form validation. */
	invalid?: boolean;
	placeholder?: string;
	/** Tick a light haptic on commit and an error buzz on a failed one, on devices that support it. */
	haptics?: boolean;
	/** Play a soft click when a phrase commits. */
	sound?: boolean;
	disabled?: boolean;
	readOnly?: boolean;
	required?: boolean;
	/** Submits the value as an ISO 8601 string with a native form. */
	name?: string;
	id?: string;
	/** Accessible name when there is no visible `label`. */
	"aria-label"?: string;
	onBlur?: (event: FocusEvent<HTMLInputElement>) => void;
	className?: string;
}

type CommitError = "unreadable" | "range" | null;

function Segment({
	text,
	reducedMotion,
	className,
}: {
	text: string;
	reducedMotion: boolean;
	className?: string;
}) {
	return (
		<span className={cn("relative inline-flex", className)}>
			<AnimatePresence mode="popLayout" initial={false}>
				<motion.span
					key={text}
					initial={
						reducedMotion
							? { opacity: 0 }
							: { opacity: 0, y: "55%", filter: "blur(3px)" }
					}
					animate={{ opacity: 1, y: 0, filter: "blur(0px)" }}
					exit={
						reducedMotion
							? { opacity: 0 }
							: { opacity: 0, y: "-55%", filter: "blur(3px)" }
					}
					transition={reducedMotion ? REDUCED_FADE : SEGMENT_SPRING}
					className="inline-block whitespace-nowrap"
				>
					{text}
				</motion.span>
			</AnimatePresence>
		</span>
	);
}

/**
 * A text field that reads dates the way people say them. Type "next Tuesday
 * 3pm" or "in 2 weeks" and a chip beneath shows the exact date it resolved to;
 * Enter or blur commits it, Escape reverts.
 */
export function NaturalDateField({
	ref,
	value: valueProp,
	defaultValue = null,
	onValueChange,
	timeZone: timeZoneProp,
	locale = "en-US",
	minDate,
	maxDate,
	referenceDate,
	label,
	description,
	errorMessage,
	invalid: invalidProp = false,
	placeholder = "Try: next Tuesday 3pm",
	haptics = true,
	sound = true,
	disabled = false,
	readOnly = false,
	required = false,
	name,
	id,
	"aria-label": ariaLabel,
	onBlur,
	className,
}: NaturalDateFieldProps) {
	const hydrated = useHydrated();
	const userTimeZone = useMemo(
		() => (hydrated ? Intl.DateTimeFormat().resolvedOptions().timeZone : "UTC"),
		[hydrated],
	);
	const timeZone = timeZoneProp ?? userTimeZone;
	const showZone = hydrated && timeZone !== userTimeZone;

	const controlled = valueProp !== undefined;
	const [internalValue, setInternalValue] = useState(defaultValue);
	const value = controlled ? valueProp : internalValue;

	// The phrase behind the current value, so the field keeps showing what was
	// typed. A value from outside (a reset, a preset) gets a generated phrase.
	const [committed, setCommitted] = useState<{
		date: Date | null;
		text: string;
		hasTime: boolean;
	} | null>(null);
	const committedMatches =
		committed !== null &&
		(committed.date?.getTime() ?? null) === (value?.getTime() ?? null);
	const committedText = committedMatches
		? committed.text
		: value && hydrated
			? toPhrase(value, timeZone, locale)
			: "";
	const committedHasTime = committedMatches
		? committed.hasTime
		: value
			? (() => {
					const wall = zoned(value, timeZone);
					return wall.hour !== 0 || wall.minute !== 0;
				})()
			: false;

	/** What the user is typing; `null` while the field shows the committed phrase. */
	const [draft, setDraft] = useState<string | null>(null);
	const text = draft ?? committedText;
	const [now, setNow] = useState(() => new Date());
	const reference = referenceDate ?? now;

	const draftResult = useMemo(
		() =>
			draft !== null && hydrated
				? parseNaturalDate(draft, {
						referenceDate: reference,
						timeZone,
						locale,
					})
				: null,
		[draft, hydrated, reference, timeZone, locale],
	);
	// While a known phrase is being edited ("tomorrow" → "tomorrow 9" →
	// "tomorrow 9am"), its last reading stays on screen, dimmed, so the chip
	// doesn't blink out on every half-typed word.
	const [lastGood, setLastGood] = useState<{
		phrase: string;
		result: ParsedNaturalDate;
	} | null>(null);
	if (draft !== null && draftResult && lastGood?.phrase !== draft) {
		setLastGood({ phrase: draft, result: draftResult });
	}
	const stale =
		draft !== null &&
		!draftResult &&
		lastGood !== null &&
		draft.trim() !== "" &&
		isEditOf(draft, lastGood.phrase);
	const valueResult = useMemo(
		() =>
			value && hydrated ? { date: value, hasTime: committedHasTime } : null,
		[value, hydrated, committedHasTime],
	);
	const result: ParsedNaturalDate | null =
		draft !== null
			? (draftResult ?? (stale ? (lastGood?.result ?? null) : null))
			: valueResult;
	const issue = result ? rangeIssue(result, timeZone, minDate, maxDate) : null;

	const [commitError, setCommitError] = useState<CommitError>(null);
	const shownError = commitError;
	const invalid = invalidProp || shownError !== null || issue !== null;

	const prefersReducedMotion = useReducedMotion() ?? false;
	const configReducedMotion = useReducedMotionConfig() ?? false;
	const reducedMotion = prefersReducedMotion || configReducedMotion;
	const { trigger: haptic } = useWebHaptics();
	const { click: playClick } = useTiks({
		theme: "soft",
		volume: 0.35,
		// Sound stays on under reduced motion; only movement is reduced.
		respectReducedMotion: false,
	});

	const generatedId = useId();
	const inputId = id ?? `${generatedId}-input`;
	const resultId = `${generatedId}-result`;
	const messageId = `${generatedId}-message`;
	const inputRef = useRef<HTMLInputElement>(null);
	const [controlScope, animateControl] = useAnimate<HTMLDivElement>();

	const chip = useMemo(
		() =>
			result ? formatChip(result, reference, timeZone, locale, showZone) : null,
		[result, reference, timeZone, locale, showZone],
	);

	const emit = (date: Date | null, details: NaturalDateFieldDetails) => {
		setCommitted({ date, text: details.text, hasTime: details.hasTime });
		if (!controlled) setInternalValue(date);
		onValueChange?.(date, details);
	};

	const shake = () => {
		if (haptics) void haptic("error");
		const control = controlScope.current;
		if (!control || reducedMotion) return;
		animateControl(
			control,
			{ x: SHAKE_KEYFRAMES },
			{ duration: 0.24, ease: "easeOut" },
		);
	};

	/**
	 * Commits a phrase. Returns whether it changed the field or failed, so
	 * Enter knows to stay in the field instead of submitting the form.
	 */
	const commitPhrase = (
		input: string,
		parsed: ParsedNaturalDate | null,
		feedback: boolean,
	) => {
		const phrase = input.trim();
		if (phrase === "") {
			setDraft(null);
			setCommitError(null);
			if (value !== null) emit(null, { text: "", hasTime: false });
			return true;
		}
		const outOfRange = parsed
			? rangeIssue(parsed, timeZone, minDate, maxDate)
			: null;
		if (!parsed || outOfRange) {
			setDraft(input);
			setCommitError(parsed ? "range" : "unreadable");
			if (feedback) shake();
			return true;
		}
		setDraft(null);
		setCommitError(null);
		const unchanged =
			value?.getTime() === parsed.date.getTime() &&
			committedHasTime === parsed.hasTime;
		emit(parsed.date, { text: phrase, hasTime: parsed.hasTime });
		if (feedback && !unchanged) {
			if (haptics) void haptic("light");
			if (sound) playClick();
		}
		return true;
	};

	const commit = () => {
		if (draft === null) return false;
		// Focus and blur without an edit keep the value, even for relative
		// phrases like "in 2 hours" that would now read a little later.
		if (draft === committedText) {
			setDraft(null);
			return false;
		}
		return commitPhrase(draft, draftResult, true);
	};

	useImperativeHandle(ref, () => ({
		focus: () => inputRef.current?.focus(),
		setPhrase: (phrase, options) => {
			const at = new Date();
			setNow(at);
			if (options?.commit) {
				commitPhrase(
					phrase,
					parseNaturalDate(phrase, {
						referenceDate: referenceDate ?? at,
						timeZone,
						locale,
					}),
					false,
				);
				return;
			}
			setDraft(phrase);
			setCommitError(null);
		},
	}));

	const revert = () => {
		if (draft === null && commitError === null) return false;
		setDraft(null);
		setCommitError(null);
		return true;
	};

	const handleChange = (event: ChangeEvent<HTMLInputElement>) => {
		const next = event.currentTarget.value;
		setNow(new Date());
		setDraft(next);
		// A failed commit stays marked until the phrase reads as a valid date.
		if (
			commitError === "range" ||
			(commitError === "unreadable" &&
				parseNaturalDate(next, { referenceDate: reference, timeZone, locale }))
		) {
			setCommitError(null);
		}
		// Emptying the field clears the value straight away.
		if (next.trim() === "" && value !== null) {
			setCommitError(null);
			emit(null, { text: "", hasTime: false });
		}
	};

	const handleKeyDown = (event: KeyboardEvent<HTMLInputElement>) => {
		if (event.nativeEvent.isComposing) return;
		if (event.key === "Enter") {
			// Only an edit is held back; an unchanged field lets Enter submit its form.
			if (draft !== null && commit()) event.preventDefault();
		} else if (event.key === "Escape") {
			// Handled here only when there is something to revert, so a dialog
			// around the field still closes on a second Escape.
			if (revert()) {
				event.preventDefault();
				event.stopPropagation();
			}
		}
	};

	const handleFocus = () => setNow(new Date());

	const handleBlur = (event: FocusEvent<HTMLInputElement>) => {
		commit();
		onBlur?.(event);
	};

	const clear = () => {
		setDraft(null);
		setCommitError(null);
		if (value !== null) emit(null, { text: "", hasTime: false });
		else setCommitted(null);
		inputRef.current?.focus();
	};

	// Announces the parse once typing pauses, not on every keystroke.
	const [announcement, setAnnouncement] = useState("");
	const spoken =
		draft !== null && chip && !issue && !stale ? chip.spoken : null;
	useEffect(() => {
		if (!spoken) return;
		const timer = window.setTimeout(
			() => setAnnouncement(`Parsed as ${spoken}`),
			ANNOUNCE_DELAY,
		);
		return () => window.clearTimeout(timer);
	}, [spoken]);

	// A native form reset returns an uncontrolled field to its `defaultValue`.
	const defaultValueRef = useRef(defaultValue);
	useLayoutEffect(() => {
		defaultValueRef.current = defaultValue;
	});
	useEffect(() => {
		const form = inputRef.current?.form;
		if (!form || controlled) return;
		const reset = () => {
			setInternalValue(defaultValueRef.current);
			setCommitted(null);
			setDraft(null);
			setCommitError(null);
		};
		form.addEventListener("reset", reset);
		return () => form.removeEventListener("reset", reset);
	}, [controlled]);

	// The chip springs to the width of its text instead of snapping, so a
	// changed weekday or time morphs it in place.
	const chipInnerRef = useRef<HTMLSpanElement>(null);
	const [chipWidth, setChipWidth] = useState<number | null>(null);
	const hasChip = chip !== null;
	useLayoutEffect(() => {
		const inner = chipInnerRef.current;
		if (!hasChip || !inner) {
			setChipWidth(null);
			return;
		}
		const measure = () => setChipWidth(inner.offsetWidth);
		measure();
		const observer = new ResizeObserver(measure);
		observer.observe(inner);
		return () => observer.disconnect();
	}, [hasChip]);

	const bound = issue === "min" ? minDate : issue === "max" ? maxDate : null;
	const rangeMessage = bound
		? `${issue === "min" ? "Pick a date on or after" : "Pick a date on or before"} ${formatBound(bound, timeZone, locale)}`
		: null;
	const unreadableMessage = errorMessage ?? (
		<>Couldn't read that as a date. Try “Friday 5pm” or “in 2 weeks”.</>
	);
	const hint =
		description === undefined ? (
			<>Type it like you’d say it: “tomorrow 9am”</>
		) : (
			description
		);
	const message =
		shownError === "unreadable"
			? unreadableMessage
			: chip
				? rangeMessage
				: hint;
	const messageTone = shownError === "unreadable" ? "error" : "hint";
	const inactive = disabled || readOnly;
	const describedBy = [
		chip && !stale ? resultId : null,
		message ? messageId : null,
	]
		.filter(Boolean)
		.join(" ");

	return (
		<div
			data-slot="natural-date-field"
			data-invalid={invalid || undefined}
			data-disabled={disabled || undefined}
			className={cn("flex w-full min-w-0 flex-col gap-2", className)}
		>
			{label ? (
				<label
					htmlFor={inputId}
					data-slot="natural-date-field-label"
					className="w-fit select-none font-medium text-foreground text-sm leading-none"
				>
					{label}
				</label>
			) : null}
			<div
				ref={controlScope}
				data-slot="natural-date-field-control"
				data-invalid={invalid || undefined}
				className={cn(
					"relative flex h-10 w-full min-w-0 items-center gap-2 rounded-lg border border-input bg-transparent pr-1.5 pl-3 shadow-xs transition-[border-color,box-shadow] dark:bg-input/30",
					"has-[input:focus-visible]:border-ring has-[input:focus-visible]:ring-3 has-[input:focus-visible]:ring-ring/50",
					"data-invalid:border-destructive data-invalid:has-[input:focus-visible]:ring-destructive/20 dark:data-invalid:has-[input:focus-visible]:ring-destructive/40",
					disabled && "cursor-not-allowed opacity-50",
				)}
			>
				<CalendarClock
					aria-hidden
					className={cn(
						"size-4 shrink-0 transition-colors",
						chip && !issue ? "text-foreground" : "text-muted-foreground",
					)}
				/>
				<input
					ref={inputRef}
					id={inputId}
					data-slot="natural-date-field-input"
					type="text"
					autoComplete="off"
					autoCorrect="off"
					autoCapitalize="none"
					spellCheck={false}
					enterKeyHint="done"
					placeholder={placeholder}
					aria-label={label ? undefined : ariaLabel}
					aria-describedby={describedBy || undefined}
					aria-invalid={invalid || undefined}
					aria-required={required || undefined}
					required={required}
					disabled={disabled}
					readOnly={readOnly}
					value={text}
					onChange={handleChange}
					onKeyDown={handleKeyDown}
					onFocus={handleFocus}
					onBlur={handleBlur}
					className="h-full min-w-0 flex-1 bg-transparent text-base text-foreground outline-none placeholder:text-muted-foreground/70 disabled:cursor-not-allowed sm:text-sm"
				/>
				<AnimatePresence initial={false}>
					{text && !inactive ? (
						<motion.button
							key="clear"
							type="button"
							data-slot="natural-date-field-clear"
							aria-label="Clear date"
							onPointerDown={(event) => event.preventDefault()}
							onClick={clear}
							initial={{ opacity: 0, scale: reducedMotion ? 1 : 0.8 }}
							animate={{ opacity: 1, scale: 1 }}
							exit={{ opacity: 0, scale: reducedMotion ? 1 : 0.8 }}
							transition={{ duration: 0.12, ease: "easeOut" }}
							className="inline-flex pointer-coarse:size-9 size-7 shrink-0 cursor-pointer items-center justify-center rounded-md text-muted-foreground outline-none transition-colors hover:bg-muted hover:text-foreground focus-visible:ring-3 focus-visible:ring-ring/50 active:scale-[0.96]"
						>
							<X aria-hidden className="size-3.5" />
						</motion.button>
					) : null}
				</AnimatePresence>
			</div>
			{/* A fixed-height row, so the chip and messages never move the layout. */}
			<div
				data-slot="natural-date-field-result"
				className="relative flex min-h-7 flex-wrap items-center gap-x-2 gap-y-1"
			>
				<AnimatePresence initial={false}>
					{chip ? (
						<motion.span
							key="chip"
							data-slot="natural-date-field-chip"
							data-out-of-range={issue ? "" : undefined}
							data-stale={stale ? "" : undefined}
							aria-hidden
							initial={
								reducedMotion
									? { opacity: 0 }
									: { opacity: 0, scale: 0.9, filter: "blur(2px)" }
							}
							animate={{
								opacity: stale ? 0.5 : 1,
								scale: 1,
								filter: "blur(0px)",
								width: chipWidth ?? "auto",
							}}
							exit={
								reducedMotion
									? { opacity: 0, transition: REDUCED_FADE }
									: {
											opacity: 0,
											scale: 0.95,
											filter: "blur(2px)",
											transition: { duration: 0.12, ease: "easeOut" },
										}
							}
							transition={
								reducedMotion
									? { ...REDUCED_FADE, width: { duration: 0 } }
									: CHIP_SPRING
							}
							style={{ transformOrigin: "left center" }}
							className={cn(
								"box-content inline-flex h-[1.625rem] shrink-0 items-center overflow-hidden rounded-full border text-sm shadow-xs transition-colors",
								issue
									? "border-destructive/40 bg-destructive/10 text-destructive"
									: "border-border bg-muted/60 text-foreground dark:bg-muted/40",
							)}
						>
							<span
								ref={chipInnerRef}
								className="inline-flex items-center gap-1.5 whitespace-nowrap px-2.5"
							>
								<Segment
									text={chip.weekday}
									reducedMotion={reducedMotion}
									className="font-medium"
								/>
								<Segment
									text={chip.date}
									reducedMotion={reducedMotion}
									className={issue ? undefined : "text-muted-foreground"}
								/>
								{chip.time ? (
									<>
										<span
											className={cn(
												"size-0.5 rounded-full",
												issue ? "bg-destructive/60" : "bg-muted-foreground/60",
											)}
										/>
										<Segment
											text={chip.time}
											reducedMotion={reducedMotion}
											className="font-medium tabular-nums"
										/>
									</>
								) : null}
								{chip.zone ? (
									<Segment
										text={chip.zone}
										reducedMotion={reducedMotion}
										className={cn(
											"rounded-sm px-1 font-medium text-[0.6875rem] leading-4",
											issue
												? "bg-destructive/15"
												: "bg-foreground/[0.07] text-muted-foreground dark:bg-foreground/10",
										)}
									/>
								) : null}
							</span>
						</motion.span>
					) : null}
				</AnimatePresence>
				{chip && !issue && !stale ? (
					<span
						aria-hidden
						data-slot="natural-date-field-relative"
						className="text-muted-foreground text-xs"
					>
						<Segment text={chip.relative} reducedMotion={reducedMotion} />
					</span>
				) : null}
				{message ? (
					<p
						id={messageId}
						data-slot="natural-date-field-message"
						className={cn(
							"text-xs",
							messageTone === "error" || (chip && issue)
								? "text-destructive"
								: "text-muted-foreground",
						)}
					>
						{message}
					</p>
				) : null}
			</div>
			{chip && !stale ? (
				<span id={resultId} className="sr-only">
					{issue ? `${chip.spoken}, out of range` : chip.spoken}
				</span>
			) : null}
			<span aria-live="polite" className="sr-only">
				{shownError === "unreadable"
					? "Couldn't read that as a date"
					: shownError === "range"
						? rangeMessage
						: announcement}
			</span>
			{name ? (
				<input
					type="hidden"
					name={name}
					value={value ? value.toISOString() : ""}
					disabled={disabled}
				/>
			) : null}
		</div>
	);
}

export default NaturalDateField;
