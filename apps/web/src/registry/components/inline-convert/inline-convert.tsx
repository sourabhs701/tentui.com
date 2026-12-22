"use client";

import { useTiks } from "@rexa-developer/tiks/react";
import { ChevronsUpDown } from "lucide-react";
import {
	AnimatePresence,
	motion,
	type Transition,
	useReducedMotion,
	useReducedMotionConfig,
} from "motion/react";
import {
	type ChangeEvent,
	type FocusEvent,
	type KeyboardEvent,
	type ReactNode,
	type Ref,
	useCallback,
	useEffect,
	useId,
	useLayoutEffect,
	useMemo,
	useRef,
	useState,
	useSyncExternalStore,
} from "react";
import { useWebHaptics } from "web-haptics/react";

import { cn } from "@/lib/utils";

/* -------------------------------------------------------------------------------------------------
 * Units
 * -----------------------------------------------------------------------------------------------*/

export type ConversionCategory =
	| "length"
	| "mass"
	| "volume"
	| "temperature"
	| "speed"
	| "duration"
	| "time"
	| "currency";

interface UnitDef {
	id: string;
	category: ConversionCategory;
	/** Size of one unit in the category's base unit (m, kg, L, m/s, min). */
	factor: number;
	symbol: string;
	one: string;
	many: string;
	/** Regex fragments, matched case-insensitively against the whole unit. */
	aliases: string[];
}

const UNITS: UnitDef[] = [
	{
		id: "mm",
		category: "length",
		factor: 0.001,
		symbol: "mm",
		one: "millimetre",
		many: "millimetres",
		aliases: ["mm", "millimet(?:er|re)s?"],
	},
	{
		id: "cm",
		category: "length",
		factor: 0.01,
		symbol: "cm",
		one: "centimetre",
		many: "centimetres",
		aliases: ["cm", "centimet(?:er|re)s?"],
	},
	{
		id: "m",
		category: "length",
		factor: 1,
		symbol: "m",
		one: "metre",
		many: "metres",
		aliases: ["m", "met(?:er|re)s?"],
	},
	{
		id: "km",
		category: "length",
		factor: 1000,
		symbol: "km",
		one: "kilometre",
		many: "kilometres",
		aliases: ["km", "kms", "kilomet(?:er|re)s?"],
	},
	{
		id: "in",
		category: "length",
		factor: 0.0254,
		symbol: "in",
		one: "inch",
		many: "inches",
		aliases: ["in", "inch", "inches", '"', "″"],
	},
	{
		id: "ft",
		category: "length",
		factor: 0.3048,
		symbol: "ft",
		one: "foot",
		many: "feet",
		aliases: ["ft", "foot", "feet", "'", "′"],
	},
	{
		id: "yd",
		category: "length",
		factor: 0.9144,
		symbol: "yd",
		one: "yard",
		many: "yards",
		aliases: ["yd", "yds", "yards?"],
	},
	{
		id: "mi",
		category: "length",
		factor: 1609.344,
		symbol: "mi",
		one: "mile",
		many: "miles",
		aliases: ["mi", "miles?"],
	},
	{
		id: "g",
		category: "mass",
		factor: 0.001,
		symbol: "g",
		one: "gram",
		many: "grams",
		aliases: ["g", "grams?"],
	},
	{
		id: "kg",
		category: "mass",
		factor: 1,
		symbol: "kg",
		one: "kilogram",
		many: "kilograms",
		aliases: ["kg", "kgs", "kilos?", "kilograms?"],
	},
	{
		id: "oz",
		category: "mass",
		factor: 0.028349523125,
		symbol: "oz",
		one: "ounce",
		many: "ounces",
		aliases: ["oz", "ounces?"],
	},
	{
		id: "lb",
		category: "mass",
		factor: 0.45359237,
		symbol: "lb",
		one: "pound",
		many: "pounds",
		aliases: ["lb", "lbs", "pounds?"],
	},
	{
		id: "ml",
		category: "volume",
		factor: 0.001,
		symbol: "ml",
		one: "millilitre",
		many: "millilitres",
		aliases: ["ml", "millilit(?:er|re)s?"],
	},
	{
		id: "l",
		category: "volume",
		factor: 1,
		symbol: "L",
		one: "litre",
		many: "litres",
		aliases: ["l", "lit(?:er|re)s?"],
	},
	{
		id: "floz",
		category: "volume",
		factor: 0.0295735295625,
		symbol: "fl oz",
		one: "fluid ounce",
		many: "fluid ounces",
		aliases: ["fl\\.?\\s?oz"],
	},
	{
		id: "cup",
		category: "volume",
		factor: 0.2365882365,
		symbol: "cups",
		one: "cup",
		many: "cups",
		aliases: ["cups?"],
	},
	{
		id: "gal",
		category: "volume",
		factor: 3.785411784,
		symbol: "gal",
		one: "gallon",
		many: "gallons",
		aliases: ["gal", "gallons?"],
	},
	{
		id: "kmh",
		category: "speed",
		factor: 1 / 3.6,
		symbol: "km/h",
		one: "kilometre per hour",
		many: "kilometres per hour",
		aliases: ["km/h", "kmh", "kph"],
	},
	{
		id: "mph",
		category: "speed",
		factor: 0.44704,
		symbol: "mph",
		one: "mile per hour",
		many: "miles per hour",
		aliases: ["mph"],
	},
	{
		id: "ms",
		category: "speed",
		factor: 1,
		symbol: "m/s",
		one: "metre per second",
		many: "metres per second",
		aliases: ["m/s"],
	},
	{
		id: "kn",
		category: "speed",
		factor: 0.514444,
		symbol: "kn",
		one: "knot",
		many: "knots",
		aliases: ["kn", "kt", "knots?"],
	},
	{
		id: "min",
		category: "duration",
		factor: 1,
		symbol: "min",
		one: "minute",
		many: "minutes",
		aliases: ["m", "min", "mins", "minutes?"],
	},
	{
		id: "h",
		category: "duration",
		factor: 60,
		symbol: "h",
		one: "hour",
		many: "hours",
		aliases: ["h", "hr", "hrs", "hours?"],
	},
];

const UNIT_BY_ID = new Map(UNITS.map((unit) => [unit.id, unit]));
const UNIT_MATCHERS = UNITS.map(
	(unit) =>
		[unit, new RegExp(`^(?:${unit.aliases.join("|")})$`, "iu")] as const,
);

/**
 * What each unit converts to, best first. The first entry crosses to the other
 * system (metric ↔ imperial); the rest are the alternatives ↑/↓ cycle through.
 * `base` is the amount in the category's base unit (metres, grams, minutes…),
 * never in `unit` itself: 180 cm arrives as 1.8.
 */
function targetsFor(unit: string, base: number): string[] {
	// Lengths between 30 cm and 3 m read as a person's height: feet + inches.
	const height = base >= 0.3 && base < 3;
	switch (unit) {
		case "mm":
			return ["in", "cm"];
		case "cm":
			return height ? ["ft-in", "in"] : ["in", "mm"];
		case "m":
			return height ? ["ft-in", "ft"] : ["ft", "yd"];
		case "km":
			return ["mi", "m"];
		case "in":
			return ["cm", "mm"];
		case "ft":
			return ["m", "cm"];
		case "ft-in":
			return ["cm", "m"];
		case "yd":
			return ["m", "ft"];
		case "mi":
			return ["km", "m"];
		case "g":
			return ["oz", "lb"];
		case "kg":
			return ["lb", "lb-oz"];
		case "oz":
			return ["g", "lb"];
		case "lb":
			return ["kg", "g"];
		case "lb-oz":
			return ["kg", "g"];
		case "ml":
			return ["floz", "cup"];
		case "l":
			return ["gal", "floz"];
		case "floz":
			return ["ml", "cup"];
		case "cup":
			return ["ml", "floz"];
		case "gal":
			return ["l", "ml"];
		case "kmh":
			return ["mph", "ms"];
		case "mph":
			return ["kmh", "ms"];
		case "ms":
			return ["kmh", "mph"];
		case "kn":
			return ["kmh", "mph"];
		case "min":
			return base >= 60 ? ["h-min", "h"] : ["h"];
		case "h":
			return ["h-min", "min"];
		case "h-min":
			return ["min", "h"];
		default:
			return [];
	}
}

/* -------------------------------------------------------------------------------------------------
 * Time zones
 * -----------------------------------------------------------------------------------------------*/

/**
 * Abbreviations a time can be written in. Numbers are fixed offsets in
 * minutes ("PST" is always UTC-8); strings are IANA zones that follow
 * daylight saving ("PT" is whatever Los Angeles shows that day). IST reads as
 * India Standard Time.
 */
const ZONES: Record<string, number | string> = {
	UTC: 0,
	GMT: 0,
	WET: 0,
	BST: 60,
	CET: 60,
	CEST: 120,
	EET: 120,
	EEST: 180,
	MSK: 180,
	GST: 240,
	PKT: 300,
	IST: 330,
	ICT: 420,
	SGT: 480,
	HKT: 480,
	AWST: 480,
	JST: 540,
	KST: 540,
	AEST: 600,
	AEDT: 660,
	NZST: 720,
	NZDT: 780,
	HST: -600,
	AKST: -540,
	AKDT: -480,
	PST: -480,
	PDT: -420,
	MST: -420,
	MDT: -360,
	CST: -360,
	CDT: -300,
	EST: -300,
	EDT: -240,
	PT: "America/Los_Angeles",
	MT: "America/Denver",
	CT: "America/Chicago",
	ET: "America/New_York",
};
const ZONE_PATTERN = Object.keys(ZONES)
	.sort((a, b) => b.length - a.length)
	.join("|");

const dateFormatters = new Map<string, Intl.DateTimeFormat>();
function dateFormatter(locale: string, options: Intl.DateTimeFormatOptions) {
	const key = locale + JSON.stringify(options);
	let formatter = dateFormatters.get(key);
	if (!formatter) {
		formatter = new Intl.DateTimeFormat(locale, options);
		dateFormatters.set(key, formatter);
	}
	return formatter;
}

interface Wall {
	year: number;
	month: number;
	day: number;
	hour: number;
	minute: number;
}

/** Wall-clock parts of an instant in an IANA zone. */
function zoned(date: Date, timeZone: string): Wall {
	const parts = dateFormatter("en-US", {
		timeZone,
		hourCycle: "h23",
		year: "numeric",
		month: "numeric",
		day: "numeric",
		hour: "numeric",
		minute: "numeric",
	}).formatToParts(date);
	const read = (type: Intl.DateTimeFormatPartTypes) =>
		Number(parts.find((part) => part.type === type)?.value ?? 0);
	return {
		year: read("year"),
		month: read("month"),
		day: read("day"),
		hour: read("hour") % 24,
		minute: read("minute"),
	};
}

/** Milliseconds an IANA zone is ahead of UTC at an instant. */
function zoneOffset(date: Date, timeZone: string) {
	const wall = zoned(date, timeZone);
	const asUtc = Date.UTC(
		wall.year,
		wall.month - 1,
		wall.day,
		wall.hour,
		wall.minute,
	);
	return asUtc - Math.floor(date.getTime() / 60_000) * 60_000;
}

function dayIndex(wall: Wall) {
	return Date.UTC(wall.year, wall.month - 1, wall.day) / 86_400_000;
}

/* -------------------------------------------------------------------------------------------------
 * Detection
 * -----------------------------------------------------------------------------------------------*/

/** A quantity found at the end of the text. */
export interface QuantityMatch {
	/** Index of the first character of the quantity in the text. */
	start: number;
	/** Index just past the quantity (the end of the text). */
	end: number;
	/** The quantity as typed, e.g. `"5 ft 11 in"`. */
	text: string;
	category: ConversionCategory;
	/** Unit id, e.g. `"km"`, `"ft-in"`, `"h-min"`, a time zone or a currency code. */
	unit: string;
	/** The amount in that unit. Composite units hold their total in the smaller unit. */
	amount: number;
	/** The quantity read out in words, for screen readers. */
	spoken: string;
}

/** One way to write the quantity. */
export interface Conversion {
	/** The text that replaces the quantity, e.g. `"3.11 mi"`. */
	text: string;
	/** The text in words, for screen readers. */
	spoken: string;
	/** Unit id of the result. */
	unit: string;
	/** `false` when the result is rounded. */
	exact: boolean;
}

export interface InlineConversion {
	match: QuantityMatch;
	/** Best first; `[0]` is the default suggestion. */
	conversions: Conversion[];
}

/** Exchange rates: units of each currency per one unit of a shared base. */
export type CurrencyRates = Record<string, number>;

export interface FindConversionOptions {
	/** Which kinds of quantity to look for. Defaults to all of them; `currency` also needs `rates`. */
	categories?: ConversionCategory[];
	/** BCP 47 locale for formatting results. Input numbers are read as `1,234.5`. */
	locale?: string;
	/** IANA zone times convert into. Defaults to the runtime's zone. */
	timeZone?: string;
	/** More zones to offer as alternatives for times, e.g. `["UTC", "Europe/London"]`. */
	timeZones?: string[];
	/** The day times are read on. Defaults to now. */
	referenceDate?: Date;
	/** Exchange rates against any shared base, e.g. `{ USD: 1, EUR: 0.95 }`. Currency is ignored without them. */
	rates?: CurrencyRates;
	/** Currency amounts convert into first. Defaults to the first other currency in `rates`. */
	currency?: string;
}

const NUM = "(-?(?:\\d{1,3}(?:,\\d{3})+|\\d+)(?:\\.\\d+)?|-?\\.\\d+)";
/** A quantity starts a word: not glued to a letter, digit or number punctuation. */
const EDGE = "(?<![\\p{L}\\p{N}_.,$€£¥₹])";
const SIMPLE_UNIT = new RegExp(
	`${EDGE}${NUM}(\\s*)(${UNITS.flatMap((unit) => unit.aliases).join("|")})$`,
	"iu",
);
const FEET_INCHES = new RegExp(
	`${EDGE}(\\d+)\\s*(?:ft|feet|foot|'|′)\\s*(\\d+(?:\\.\\d+)?)\\s*(?:in|inch|inches|"|″)?$`,
	"iu",
);
const POUNDS_OUNCES = new RegExp(
	`${EDGE}(\\d+)\\s*(?:lbs?|pounds?)\\s*(\\d+(?:\\.\\d+)?)\\s*(?:oz|ounces?)$`,
	"iu",
);
const HOURS_MINUTES = new RegExp(
	`${EDGE}(\\d+)\\s*(?:h|hrs?|hours?)\\s*(\\d{1,2})\\s*(?:m|mins?|minutes?)?$`,
	"iu",
);
const TEMPERATURE = new RegExp(
	`${EDGE}${NUM}\\s*(?:°\\s*(c|f)|(?:deg(?:rees?)?\\s+)?(celsius|centigrade|fahrenheit)|deg(?:rees?)?\\s+(c|f))$`,
	"iu",
);
/** A bare "C" or "F" only counts in capitals: "20C", "72 F". */
const TEMPERATURE_LETTER = new RegExp(`${EDGE}${NUM}\\s*(C|F)$`, "u");
const TIME = new RegExp(
	`${EDGE}(\\d{1,2})(?::(\\d{2}))?\\s*(am|pm|a\\.m\\.|p\\.m\\.)?\\s*(${ZONE_PATTERN})$`,
	"iu",
);
const CURRENCY_SYMBOLS: Record<string, string> = {
	$: "USD",
	"€": "EUR",
	"£": "GBP",
	"¥": "JPY",
	"₹": "INR",
};
const CURRENCY_PREFIX = new RegExp(
	`(?<![\\p{L}\\p{N}_])([$€£¥₹])\\s?${NUM}(k)?$`,
	"iu",
);
const CURRENCY_SUFFIX = new RegExp(`${EDGE}${NUM}(k)?\\s?([A-Za-z]{3})$`, "u");

const ALL_CATEGORIES: ConversionCategory[] = [
	"length",
	"mass",
	"volume",
	"temperature",
	"speed",
	"duration",
	"time",
	"currency",
];

function toNumber(text: string) {
	return Number(text.replace(/,/g, ""));
}

const numberFormatters = new Map<string, Intl.NumberFormat>();
function numberFormatter(locale: string, options: Intl.NumberFormatOptions) {
	const key = locale + JSON.stringify(options);
	let formatter = numberFormatters.get(key);
	if (!formatter) {
		formatter = new Intl.NumberFormat(locale, options);
		numberFormatters.set(key, formatter);
	}
	return formatter;
}

/** Fewer decimals for bigger numbers: 3.11, 13.1, 254. */
function decimalsFor(value: number) {
	const size = Math.abs(value);
	return size >= 100 ? 0 : size >= 10 ? 1 : 2;
}

function roundTo(value: number, decimals: number) {
	const scale = 10 ** decimals;
	return Math.round(value * scale) / scale;
}

function isClose(a: number, b: number) {
	return Math.abs(a - b) <= 1e-9 * Math.max(1, Math.abs(a));
}

function spokenAmount(amount: number, one: string, many: string) {
	return `${amount} ${Math.abs(amount) === 1 ? one : many}`;
}

/** Writes an amount, in the category's base unit, as a unit. */
function formatUnit(
	target: string,
	base: number,
	locale: string,
): Conversion | null {
	const format = (value: number, decimals: number) =>
		numberFormatter(locale, { maximumFractionDigits: decimals }).format(value);

	if (target === "ft-in" || target === "lb-oz") {
		const [big, small, per, bigWords, smallWords] =
			target === "ft-in"
				? (["ft", "in", 12, ["foot", "feet"], ["inch", "inches"]] as const)
				: (["lb", "oz", 16, ["pound", "pounds"], ["ounce", "ounces"]] as const);
		const smallUnit = UNIT_BY_ID.get(small);
		if (!smallUnit) return null;
		const total = base / smallUnit.factor;
		const rounded = Math.round(total);
		const whole = Math.floor(rounded / per);
		const rest = rounded - whole * per;
		if (whole === 0) return null;
		return {
			text: rest
				? `${format(whole, 0)} ${big} ${rest} ${small}`
				: `${format(whole, 0)} ${big}`,
			spoken: rest
				? `${spokenAmount(whole, bigWords[0], bigWords[1])} ${spokenAmount(rest, smallWords[0], smallWords[1])}`
				: spokenAmount(whole, bigWords[0], bigWords[1]),
			unit: target,
			exact: isClose(rounded, total),
		};
	}

	if (target === "h-min") {
		const rounded = Math.round(base);
		const hours = Math.floor(rounded / 60);
		const minutes = rounded - hours * 60;
		if (hours === 0) return null;
		return {
			text: minutes ? `${hours} h ${minutes} min` : `${hours} h`,
			spoken: minutes
				? `${spokenAmount(hours, "hour", "hours")} ${spokenAmount(minutes, "minute", "minutes")}`
				: spokenAmount(hours, "hour", "hours"),
			unit: target,
			exact: isClose(rounded, base),
		};
	}

	const unit = UNIT_BY_ID.get(target);
	if (!unit) return null;
	const value = base / unit.factor;
	const decimals = decimalsFor(value);
	const rounded = roundTo(value, decimals);
	if (rounded === 0) return null;
	const symbol = unit.id === "cup" && rounded === 1 ? "cup" : unit.symbol;
	return {
		text: `${format(rounded, decimals)} ${symbol}`,
		spoken: spokenAmount(rounded, unit.one, unit.many),
		unit: unit.id,
		exact: isClose(rounded, value),
	};
}

const TEMPERATURE_UNITS = {
	c: { symbol: "°C", words: "degrees Celsius" },
	f: { symbol: "°F", words: "degrees Fahrenheit" },
	k: { symbol: "K", words: "kelvin" },
} as const;

function formatTemperature(
	target: keyof typeof TEMPERATURE_UNITS,
	celsius: number,
	locale: string,
): Conversion {
	const value =
		target === "c"
			? celsius
			: target === "f"
				? (celsius * 9) / 5 + 32
				: celsius + 273.15;
	// Oven temperatures don't need tenths: "177 °C", but "22.2 °C".
	const decimals = Math.abs(value) >= 100 ? 0 : 1;
	const rounded = roundTo(value, decimals);
	// "-0 °C" reads oddly; a rounded zero is just zero.
	const shown = Object.is(rounded, -0) ? 0 : rounded;
	const { symbol, words } = TEMPERATURE_UNITS[target];
	const number = numberFormatter(locale, {
		maximumFractionDigits: decimals,
	}).format(shown);
	return {
		text: `${number} ${symbol}`,
		spoken: `${shown} ${words}`,
		unit: target,
		exact: isClose(shown, value),
	};
}

interface Reading {
	start: number;
	category: ConversionCategory;
	unit: string;
	amount: number;
	spoken: string;
	conversions: () => Conversion[];
}

function readUnits(
	text: string,
	locale: string,
	enabled: Set<ConversionCategory>,
): Reading[] {
	const readings: Reading[] = [];
	const fromBase = (unit: string, base: number) =>
		targetsFor(unit, base)
			.map((target) => formatUnit(target, base, locale))
			.filter((conversion): conversion is Conversion => conversion !== null);

	let match = text.match(FEET_INCHES);
	if (match?.index !== undefined && enabled.has("length")) {
		const inches = Number(match[1]) * 12 + Number(match[2]);
		readings.push({
			start: match.index,
			category: "length",
			unit: "ft-in",
			amount: inches,
			spoken: `${spokenAmount(Number(match[1]), "foot", "feet")} ${spokenAmount(Number(match[2]), "inch", "inches")}`,
			conversions: () => fromBase("ft-in", inches * 0.0254),
		});
	}

	match = text.match(POUNDS_OUNCES);
	if (match?.index !== undefined && enabled.has("mass")) {
		const ounces = Number(match[1]) * 16 + Number(match[2]);
		readings.push({
			start: match.index,
			category: "mass",
			unit: "lb-oz",
			amount: ounces,
			spoken: `${spokenAmount(Number(match[1]), "pound", "pounds")} ${spokenAmount(Number(match[2]), "ounce", "ounces")}`,
			conversions: () => fromBase("lb-oz", ounces * 0.028349523125),
		});
	}

	match = text.match(HOURS_MINUTES);
	if (match?.index !== undefined && enabled.has("duration")) {
		const minutes = Number(match[1]) * 60 + Number(match[2]);
		if (Number(match[2]) < 60) {
			readings.push({
				start: match.index,
				category: "duration",
				unit: "h-min",
				amount: minutes,
				spoken: `${spokenAmount(Number(match[1]), "hour", "hours")} ${spokenAmount(Number(match[2]), "minute", "minutes")}`,
				conversions: () => fromBase("h-min", minutes),
			});
		}
	}

	match = text.match(SIMPLE_UNIT);
	if (match?.index !== undefined) {
		const amount = toNumber(match[1]);
		const spaced = match[2] !== "";
		const alias = match[3];
		let units = UNIT_MATCHERS.filter(
			([unit, pattern]) => enabled.has(unit.category) && pattern.test(alias),
		).map(([unit]) => unit);
		// A bare "m" is metres or minutes. "90m" (no space, whole number) is
		// usually minutes, so it offers those first and metres second; "90 m" and
		// "1.5m" are metres only.
		if (units.length > 1) {
			units =
				!spaced && Number.isInteger(amount)
					? units.reverse()
					: units.filter((unit) => unit.category !== "duration");
		}
		for (const unit of units) {
			if (!Number.isFinite(amount)) break;
			// Durations and sizes are never negative.
			if (amount < 0) continue;
			readings.push({
				start: match.index,
				category: unit.category,
				unit: unit.id,
				amount,
				spoken: spokenAmount(amount, unit.one, unit.many),
				conversions: () => fromBase(unit.id, amount * unit.factor),
			});
		}
	}

	if (enabled.has("temperature")) {
		const word = text.match(TEMPERATURE);
		const letter = word ? null : text.match(TEMPERATURE_LETTER);
		const found = word ?? letter;
		if (found?.index !== undefined) {
			const amount = toNumber(found[1]);
			const scale = (
				word ? (word[2] ?? word[3] ?? word[4] ?? "") : (letter?.[2] ?? "")
			).toLowerCase();
			const from = scale.startsWith("f") ? "f" : "c";
			const celsius = from === "f" ? ((amount - 32) * 5) / 9 : amount;
			if (Number.isFinite(amount)) {
				readings.push({
					start: found.index,
					category: "temperature",
					unit: from,
					amount,
					spoken: `${amount} ${TEMPERATURE_UNITS[from].words}`,
					conversions: () => [
						formatTemperature(from === "c" ? "f" : "c", celsius, locale),
						formatTemperature("k", celsius, locale),
					],
				});
			}
		}
	}

	return readings;
}

function readTime(
	text: string,
	locale: string,
	timeZone: string,
	timeZones: string[],
	reference: Date,
): Reading | null {
	const match = text.match(TIME);
	if (match?.index === undefined) return null;
	let hour = Number(match[1]);
	const minute = Number(match[2] ?? 0);
	const meridiem = match[3]?.toLowerCase();
	// "15:30 CET" or "3pm PST", never a bare "5 ET".
	if (!meridiem && match[2] === undefined) return null;
	if (minute > 59) return null;
	if (meridiem) {
		if (hour < 1 || hour > 12) return null;
		hour = (hour % 12) + (meridiem.startsWith("p") ? 12 : 0);
	} else if (hour > 23) return null;

	const zoneKey = match[4].toUpperCase();
	const zone = ZONES[zoneKey];
	if (zone === undefined) return null;

	// The wall clock "today" in the source zone, then the instant it names.
	let instant: number;
	let sourceDay: number;
	if (typeof zone === "number") {
		const wall = new Date(reference.getTime() + zone * 60_000);
		const civil = Date.UTC(
			wall.getUTCFullYear(),
			wall.getUTCMonth(),
			wall.getUTCDate(),
		);
		sourceDay = civil / 86_400_000;
		instant = civil + (hour * 60 + minute - zone) * 60_000;
	} else {
		const wall = zoned(reference, zone);
		const civil = Date.UTC(wall.year, wall.month - 1, wall.day);
		sourceDay = civil / 86_400_000;
		const guess = civil + (hour * 60 + minute) * 60_000;
		instant = guess - zoneOffset(new Date(guess), zone);
		instant = guess - zoneOffset(new Date(instant), zone);
	}
	const sourceOffset =
		typeof zone === "number"
			? zone * 60_000
			: zoneOffset(new Date(instant), zone);

	const date = new Date(instant);
	const seen = new Set<number>([sourceOffset]);
	const targets: string[] = [];
	for (const target of [timeZone, ...timeZones, "UTC"]) {
		let offset: number;
		try {
			offset = zoneOffset(date, target);
		} catch {
			continue;
		}
		if (seen.has(offset)) continue;
		seen.add(offset);
		targets.push(target);
	}

	const conversions = targets.slice(0, 3).map((target): Conversion => {
		const clock = dateFormatter(locale, {
			timeZone: target,
			hour: "numeric",
			minute: "2-digit",
			timeZoneName: "short",
		}).format(date);
		const spokenClock = dateFormatter(locale, {
			timeZone: target,
			hour: "numeric",
			minute: "2-digit",
			timeZoneName: "long",
		}).format(date);
		const shift = dayIndex(zoned(date, target)) - sourceDay;
		const note = shift > 0 ? " (next day)" : shift < 0 ? " (day before)" : "";
		return {
			text: `${clock}${note}`,
			spoken: `${spokenClock}${note}`,
			unit: target,
			exact: true,
		};
	});

	return {
		start: match.index,
		category: "time",
		unit: zoneKey,
		amount: hour * 60 + minute,
		spoken: match[0].trim(),
		conversions: () => conversions,
	};
}

function readCurrency(
	text: string,
	locale: string,
	rates: CurrencyRates,
	currency: string | undefined,
): Reading | null {
	const prefix = text.match(CURRENCY_PREFIX);
	const suffix = prefix ? null : text.match(CURRENCY_SUFFIX);
	const found = prefix ?? suffix;
	if (found?.index === undefined) return null;
	const code = prefix
		? CURRENCY_SYMBOLS[prefix[1]]
		: (suffix?.[3] ?? "").toUpperCase();
	const raw = prefix ? prefix[2] : (suffix?.[1] ?? "");
	const thousands = Boolean(prefix ? prefix[3] : suffix?.[2]);
	const rate = code ? rates[code] : undefined;
	if (!code || !rate) return null;
	const amount = toNumber(raw) * (thousands ? 1000 : 1);
	if (!Number.isFinite(amount) || amount < 0) return null;

	const order = [
		...(currency ? [currency.toUpperCase()] : []),
		...Object.keys(rates),
	];
	const targets = [...new Set(order)].filter(
		(target) => target !== code && rates[target],
	);
	const conversions = targets.slice(0, 3).map((target): Conversion => {
		const value = (amount / rate) * (rates[target] ?? 0);
		// Cents only matter on small amounts: "$15.79", but "€1,140".
		const options = {
			style: "currency",
			currency: target,
			...(value >= 1000
				? { minimumFractionDigits: 0, maximumFractionDigits: 0 }
				: {}),
		} as const;
		return {
			text: numberFormatter(locale, options).format(value),
			spoken: numberFormatter(locale, {
				...options,
				currencyDisplay: "name",
			}).format(value),
			unit: target,
			exact: false,
		};
	});

	return {
		start: found.index,
		category: "currency",
		unit: code,
		amount,
		spoken: numberFormatter(locale, {
			style: "currency",
			currency: code,
			currencyDisplay: "name",
		}).format(amount),
		conversions: () => conversions,
	};
}

/**
 * Looks for a quantity at the very end of `text` (where the caret is while
 * typing) and lists what it converts to: "5 km" → "3.11 mi", "5 ft 11 in" →
 * "180 cm", "1h30" → "90 min", "3pm PST" → your time zone. Returns `null`
 * when the text doesn't end in something it can convert.
 */
export function findConversion(
	text: string,
	{
		categories = ALL_CATEGORIES,
		locale = "en-US",
		timeZone = Intl.DateTimeFormat().resolvedOptions().timeZone,
		timeZones = [],
		referenceDate,
		rates,
		currency,
	}: FindConversionOptions = {},
): InlineConversion | null {
	if (!text || /\s$/.test(text)) return null;
	const enabled = new Set(categories);
	const readings = readUnits(text, locale, enabled);
	if (enabled.has("time")) {
		const time = readTime(
			text,
			locale,
			timeZone,
			timeZones,
			referenceDate ?? new Date(),
		);
		if (time) readings.push(time);
	}
	if (enabled.has("currency") && rates) {
		const money = readCurrency(text, locale, rates, currency);
		if (money) readings.push(money);
	}
	if (readings.length === 0) return null;

	// The longest reading wins ("5 ft 11 in" over "11 in"); readings that start
	// at the same place ("90m") all contribute, first one first.
	const start = Math.min(...readings.map((reading) => reading.start));
	const chosen = readings.filter((reading) => reading.start === start);
	const quantity = text.slice(start);
	// "1h" and "1 h" are the same thing, so neither is offered for the other.
	const keyOf = (value: string) => value.toLowerCase().replace(/\s+/g, "");
	const seen = new Set<string>([keyOf(quantity)]);
	const conversions: Conversion[] = [];
	for (const reading of chosen) {
		for (const conversion of reading.conversions()) {
			const key = keyOf(conversion.text);
			if (seen.has(key)) continue;
			seen.add(key);
			conversions.push(conversion);
		}
	}
	const [first] = chosen;
	if (!first || conversions.length === 0) return null;
	return {
		match: {
			start,
			end: text.length,
			text: quantity,
			category: first.category,
			unit: first.unit,
			amount: first.amount,
			spoken: first.spoken,
		},
		conversions,
	};
}

/* -------------------------------------------------------------------------------------------------
 * Component
 * -----------------------------------------------------------------------------------------------*/

/** The accepted value flies from the suggestion into the quantity's place. */
const FLIGHT_SPRING: Transition = {
	type: "spring",
	stiffness: 620,
	damping: 44,
	mass: 0.7,
};
/** A new alternative rolls into the suggestion. */
const ROLL_SPRING: Transition = {
	type: "spring",
	stiffness: 560,
	damping: 40,
	mass: 0.7,
};
const QUICK_FADE: Transition = { duration: 0.12, ease: "easeOut" };
/** Ms before a suggestion is announced, so typing doesn't flood the reader. */
const ANNOUNCE_DELAY = 500;
/** Gap between the text and the suggestion, in px. */
const GHOST_GAP = 6;

const subscribeNothing = () => () => {};
/** `false` on the server and during hydration, `true` after. */
function useHydrated() {
	return useSyncExternalStore(
		subscribeNothing,
		() => true,
		() => false,
	);
}

export interface InlineConvertDetail {
	/** The quantity that was replaced. */
	from: QuantityMatch;
	/** What replaced it. */
	to: Conversion;
	/** The field's text after the replacement. */
	value: string;
}

export interface InlineConvertProps extends FindConversionOptions {
	/** Ref to the underlying `<input>`. */
	ref?: Ref<HTMLInputElement>;
	/** Controlled text. */
	value?: string;
	/** Initial text when uncontrolled. */
	defaultValue?: string;
	/** Called on every edit, including an accepted conversion. */
	onValueChange?: (value: string) => void;
	/** Called when a suggestion is accepted (Tab or a tap), with what was replaced. */
	onConvert?: (detail: InlineConvertDetail) => void;
	/** Visible label, associated with the input. */
	label?: ReactNode;
	/** Hint under the field. `null` hides it. */
	description?: ReactNode;
	placeholder?: string;
	/** Tick a light haptic when a conversion is accepted, on devices that support it. */
	haptics?: boolean;
	/** Play a soft click when a conversion is accepted. */
	sound?: boolean;
	disabled?: boolean;
	readOnly?: boolean;
	required?: boolean;
	/** Submits the text with a native form. */
	name?: string;
	id?: string;
	/** Accessible name when there is no visible `label`. */
	"aria-label"?: string;
	onBlur?: (event: FocusEvent<HTMLInputElement>) => void;
	onKeyDown?: (event: KeyboardEvent<HTMLInputElement>) => void;
	className?: string;
}

interface Flight {
	id: number;
	start: number;
	text: string;
	previous: string;
	/** Horizontal distance from the suggestion to the quantity, in px. */
	dx: number;
}

/**
 * A text field that spots quantities as you type ("5 km", "5 ft 11 in",
 * "1h30", "72 °F", "3pm PST", "$40") and shows the converted value inline,
 * right after the caret. Tab (or a tap) swaps it in; ↑/↓ pick another unit;
 * Escape dismisses it.
 */
export function InlineConvert({
	ref,
	value: valueProp,
	defaultValue = "",
	onValueChange,
	onConvert,
	categories,
	locale = "en-US",
	timeZone: timeZoneProp,
	timeZones,
	referenceDate,
	rates,
	currency,
	label,
	description,
	placeholder = "Try 5 km, 1h30 or 3pm PST",
	haptics = true,
	sound = true,
	disabled = false,
	readOnly = false,
	required = false,
	name,
	id,
	"aria-label": ariaLabel,
	onBlur,
	onKeyDown,
	className,
}: InlineConvertProps) {
	const hydrated = useHydrated();
	const controlled = valueProp !== undefined;
	const [internalValue, setInternalValue] = useState(defaultValue);
	const text = controlled ? valueProp : internalValue;

	const [focused, setFocused] = useState(false);
	const [caretAtEnd, setCaretAtEnd] = useState(true);
	const [dismissed, setDismissed] = useState<string | null>(null);
	const [choice, setChoice] = useState<{ key: string; index: number }>({
		key: "",
		index: 0,
	});
	const [flight, setFlight] = useState<Flight | null>(null);
	const [ghostWidth, setGhostWidth] = useState(0);
	const [overflowing, setOverflowing] = useState(false);
	const [announcement, setAnnouncement] = useState("");

	const prefersReducedMotion = useReducedMotion() ?? false;
	const configReducedMotion = useReducedMotionConfig() ?? false;
	const reducedMotion = prefersReducedMotion || configReducedMotion;
	const { trigger: haptic } = useWebHaptics();
	const { click: playClick } = useTiks({
		theme: "soft",
		volume: 0.35,
		respectReducedMotion: false,
	});

	const generatedId = useId();
	const inputId = id ?? `${generatedId}-input`;
	const hintId = `${generatedId}-hint`;
	const suggestionId = `${generatedId}-suggestion`;
	const inputRef = useRef<HTMLInputElement>(null);
	const innerRef = useRef<HTMLDivElement>(null);
	const tokenRef = useRef<HTMLSpanElement>(null);
	const ghostRef = useRef<HTMLButtonElement>(null);
	const ghostValueRef = useRef<HTMLSpanElement>(null);
	const pendingCaret = useRef<number | null>(null);
	const flightCount = useRef(0);

	const setRefs = useCallback(
		(node: HTMLInputElement | null) => {
			inputRef.current = node;
			if (typeof ref === "function") return ref(node);
			if (ref) ref.current = node;
		},
		[ref],
	);

	// Reading the user's zone and formatting numbers waits for hydration, so the
	// server and client render the same thing.
	const timeZone =
		timeZoneProp ??
		(hydrated ? Intl.DateTimeFormat().resolvedOptions().timeZone : "UTC");
	const categoryKey = categories?.join(",");
	const zonesKey = timeZones?.join(",");
	const ratesKey = rates ? JSON.stringify(rates) : "";
	// biome-ignore lint/correctness/useExhaustiveDependencies: keyed by content so inline arrays and objects don't re-run detection.
	const detected = useMemo(
		() =>
			hydrated && text
				? findConversion(text, {
						categories,
						locale,
						timeZone,
						timeZones,
						referenceDate,
						rates,
						currency,
					})
				: null,
		[
			hydrated,
			text,
			categoryKey,
			locale,
			timeZone,
			zonesKey,
			referenceDate,
			ratesKey,
			currency,
		],
	);

	const matchKey = detected
		? `${detected.match.start}:${detected.match.text}`
		: null;
	const inactive = disabled || readOnly;
	const show =
		detected !== null &&
		matchKey !== dismissed &&
		!inactive &&
		(focused ? caretAtEnd : !overflowing);
	const count = detected?.conversions.length ?? 0;
	const index = choice.key === matchKey ? choice.index % Math.max(count, 1) : 0;
	const suggestion = show ? (detected?.conversions[index] ?? null) : null;
	const match = detected?.match ?? null;

	// A flight is only drawn while the text still holds what it inserted.
	const activeFlight =
		flight &&
		text.slice(flight.start, flight.start + flight.text.length) === flight.text
			? flight
			: null;

	const setText = (next: string) => {
		if (!controlled) setInternalValue(next);
		onValueChange?.(next);
	};

	const readCaret = useCallback(() => {
		const input = inputRef.current;
		if (!input) return;
		setCaretAtEnd(
			input.selectionEnd === input.value.length &&
				input.selectionStart === input.selectionEnd,
		);
	}, []);

	// React's onSelect misses caret moves made in code (setSelectionRange), so
	// the native selectionchange event is read too. Chrome fires it on the input
	// and Safari on the document; both reach this listener.
	useEffect(() => {
		if (!focused) return;
		document.addEventListener("selectionchange", readCaret);
		return () => document.removeEventListener("selectionchange", readCaret);
	}, [focused, readCaret]);

	const accept = (conversion: Conversion) => {
		if (!match) return;
		const inner = innerRef.current;
		const token = tokenRef.current;
		const ghostValue = ghostValueRef.current;
		let dx = 0;
		if (inner && token && ghostValue && !reducedMotion) {
			// In the mirror's own px, so a zoomed or scaled page flies the same distance.
			const scale =
				inner.getBoundingClientRect().width / inner.offsetWidth || 1;
			dx =
				(ghostValue.getBoundingClientRect().left -
					token.getBoundingClientRect().left) /
				scale;
		}
		const next =
			text.slice(0, match.start) + conversion.text + text.slice(match.end);
		flightCount.current += 1;
		setFlight({
			id: flightCount.current,
			start: match.start,
			text: conversion.text,
			previous: match.text,
			dx,
		});
		// The inserted value is not suggested back ("3.11 mi" → "5 km").
		setDismissed(`${match.start}:${conversion.text}`);
		pendingCaret.current = match.start + conversion.text.length;
		setText(next);
		setAnnouncement(`Inserted ${conversion.spoken}`);
		onConvert?.({ from: match, to: conversion, value: next });
		if (haptics) void haptic("light");
		if (sound) playClick();
	};

	const cycle = (step: number) => {
		if (!matchKey || count < 2) return;
		setChoice({ key: matchKey, index: (index + step + count) % count });
	};

	const handleKeyDown = (event: KeyboardEvent<HTMLInputElement>) => {
		onKeyDown?.(event);
		if (event.defaultPrevented || event.nativeEvent.isComposing) return;
		if (!suggestion || !matchKey) return;
		const plain =
			!event.shiftKey && !event.altKey && !event.ctrlKey && !event.metaKey;
		if (event.key === "Tab" && plain) {
			event.preventDefault();
			accept(suggestion);
		} else if (event.key === "Escape") {
			// Only while there is a suggestion, so a dialog still closes on the next press.
			event.preventDefault();
			event.stopPropagation();
			setDismissed(matchKey);
			setAnnouncement("Suggestion dismissed");
		} else if (
			(event.key === "ArrowDown" || event.key === "ArrowUp") &&
			plain &&
			count > 1
		) {
			event.preventDefault();
			cycle(event.key === "ArrowDown" ? 1 : -1);
		}
	};

	const handleChange = (event: ChangeEvent<HTMLInputElement>) => {
		setText(event.currentTarget.value);
		readCaret();
	};

	// Restores the caret after an accepted conversion, once React has written the value.
	useLayoutEffect(() => {
		const input = inputRef.current;
		const caret = pendingCaret.current;
		if (!input || caret === null || input.value !== text) return;
		pendingCaret.current = null;
		if (document.activeElement === input) input.setSelectionRange(caret, caret);
		setCaretAtEnd(caret === text.length);
	}, [text]);

	// Keeps the mirror on top of the input's own (transparent) text as it scrolls.
	const syncScroll = useCallback(() => {
		const input = inputRef.current;
		const inner = innerRef.current;
		if (!input || !inner) return;
		inner.style.transform = `translateX(${-input.scrollLeft}px)`;
	}, []);

	useEffect(() => {
		const input = inputRef.current;
		if (!input) return;
		input.addEventListener("scroll", syncScroll);
		return () => input.removeEventListener("scroll", syncScroll);
	}, [syncScroll]);

	// The input reserves room on the right for the suggestion, so the caret and
	// the suggestion both stay in view at the end of a long line.
	const reserve = suggestion ? ghostWidth + GHOST_GAP + 4 : 0;
	useLayoutEffect(() => {
		const input = inputRef.current;
		const inner = innerRef.current;
		const mirror = inner?.parentElement;
		if (!input || !inner || !mirror) return;
		if (focused && caretAtEnd && reserve > 0)
			input.scrollLeft = input.scrollWidth;
		// A blurred field shows its start, so its suggestion only shows when the
		// text and the suggestion both fit. Measured from the mirror's text, not
		// the input, whose reserved padding depends on the suggestion itself.
		const fits =
			inner.offsetWidth + GHOST_GAP + ghostWidth + 24 <= mirror.clientWidth;
		setOverflowing(!focused && !fits);
		syncScroll();
	});

	useLayoutEffect(() => {
		const ghost = ghostRef.current;
		if (!suggestion || !ghost) return;
		const measure = () => setGhostWidth(ghost.offsetWidth);
		measure();
		const observer = new ResizeObserver(measure);
		observer.observe(ghost);
		return () => observer.disconnect();
	}, [suggestion]);

	// Announces a suggestion once typing pauses, not on every keystroke.
	const spoken =
		suggestion && match && focused
			? `${match.spoken} is ${suggestion.exact ? "" : "about "}${suggestion.spoken}.`
			: null;
	useEffect(() => {
		if (!spoken) return;
		const timer = window.setTimeout(
			() =>
				setAnnouncement(
					`${spoken} Press Tab to insert${count > 1 ? ", arrow keys for other units" : ""}.`,
				),
			ANNOUNCE_DELAY,
		);
		return () => window.clearTimeout(timer);
	}, [spoken, count]);

	const before = activeFlight
		? text.slice(0, activeFlight.start)
		: suggestion && match
			? text.slice(0, match.start)
			: text;
	const after = activeFlight
		? text.slice(activeFlight.start + activeFlight.text.length)
		: "";
	const hint =
		description === undefined ? (
			<>Type a quantity and press Tab to convert it.</>
		) : (
			description
		);
	const describedBy = [suggestion ? suggestionId : null, hint ? hintId : null]
		.filter(Boolean)
		.join(" ");
	const approx = suggestion ? (suggestion.exact ? "=" : "≈") : "";

	return (
		<div
			data-slot="inline-convert"
			data-disabled={disabled || undefined}
			className={cn("flex w-full min-w-0 flex-col gap-2", className)}
		>
			{label ? (
				<label
					htmlFor={inputId}
					data-slot="inline-convert-label"
					className="w-fit select-none font-medium text-foreground text-sm leading-none"
				>
					{label}
				</label>
			) : null}
			<div
				data-slot="inline-convert-control"
				className={cn(
					"relative h-10 w-full min-w-0 rounded-lg border border-input bg-transparent shadow-xs transition-[border-color,box-shadow] dark:bg-input/30",
					"has-[input:focus-visible]:border-ring has-[input:focus-visible]:ring-3 has-[input:focus-visible]:ring-ring/50",
					disabled && "cursor-not-allowed opacity-50",
				)}
			>
				<input
					ref={setRefs}
					id={inputId}
					data-slot="inline-convert-input"
					type="text"
					autoComplete="off"
					autoCorrect="off"
					autoCapitalize="none"
					spellCheck={false}
					placeholder={placeholder}
					aria-label={label ? undefined : ariaLabel}
					aria-describedby={describedBy || undefined}
					aria-keyshortcuts={suggestion ? "Tab" : undefined}
					aria-required={required || undefined}
					required={required}
					disabled={disabled}
					readOnly={readOnly}
					name={name}
					value={text}
					onChange={handleChange}
					onKeyDown={handleKeyDown}
					onSelect={readCaret}
					onFocus={() => {
						setFocused(true);
						readCaret();
					}}
					onBlur={(event) => {
						setFocused(false);
						onBlur?.(event);
					}}
					style={{ paddingRight: 12 + reserve }}
					className="absolute inset-0 size-full rounded-[inherit] bg-transparent pl-3 text-base text-transparent caret-foreground outline-none selection:bg-sky-500/25 placeholder:text-muted-foreground/70 disabled:cursor-not-allowed sm:text-sm dark:selection:bg-sky-400/30"
				/>
				{/* The visible text. The input's own text is transparent, so this mirror can
				    tint the quantity, place the suggestion after it and animate the swap. */}
				<div
					aria-hidden
					data-slot="inline-convert-mirror"
					className="pointer-events-none absolute inset-0 flex items-center overflow-hidden rounded-[inherit] pl-3 text-base text-foreground [clip-path:inset(0_0_0_0.75rem)] sm:text-sm"
				>
					<div
						ref={innerRef}
						className="relative whitespace-pre will-change-transform"
					>
						{before}
						{activeFlight ? (
							<span className="relative">
								<motion.span
									key={activeFlight.id}
									data-slot="inline-convert-landing"
									className="inline-block whitespace-pre"
									initial={
										reducedMotion
											? { opacity: 0 }
											: { x: activeFlight.dx, opacity: 0.55 }
									}
									animate={{ x: 0, opacity: 1 }}
									transition={reducedMotion ? QUICK_FADE : FLIGHT_SPRING}
									onAnimationComplete={() =>
										setFlight((current) =>
											current?.id === activeFlight.id ? null : current,
										)
									}
								>
									{activeFlight.text}
								</motion.span>
								<motion.span
									key={`${activeFlight.id}-out`}
									className="absolute top-0 left-0 whitespace-pre text-sky-700 dark:text-sky-300"
									initial={{ opacity: 1, y: 0, filter: "blur(0px)" }}
									animate={
										reducedMotion
											? { opacity: 0 }
											: { opacity: 0, y: "-45%", filter: "blur(3px)" }
									}
									transition={QUICK_FADE}
								>
									{activeFlight.previous}
								</motion.span>
							</span>
						) : suggestion && match ? (
							<span
								ref={tokenRef}
								data-slot="inline-convert-quantity"
								className="rounded-[3px] bg-sky-500/12 text-sky-700 outline-2 outline-sky-500/12 outline-solid dark:bg-sky-400/15 dark:text-sky-300 dark:outline-sky-400/15"
							>
								{match.text}
							</span>
						) : null}
						{after}
						<span className="relative inline-block h-[1em] w-0 align-middle">
							<AnimatePresence initial={false}>
								{suggestion ? (
									<motion.button
										ref={ghostRef}
										key="suggestion"
										type="button"
										tabIndex={-1}
										data-slot="inline-convert-suggestion"
										aria-label={`Insert ${suggestion.spoken}`}
										onPointerDown={(event) => event.preventDefault()}
										onClick={() => {
											accept(suggestion);
											inputRef.current?.focus();
										}}
										initial={
											reducedMotion ? { opacity: 0 } : { opacity: 0, x: -4 }
										}
										animate={{ opacity: focused ? 1 : 0.7, x: 0 }}
										exit={{ opacity: 0, transition: { duration: 0.08 } }}
										transition={QUICK_FADE}
										style={{ left: GHOST_GAP }}
										className="pointer-events-auto absolute top-1/2 inline-flex h-6 -translate-y-1/2 cursor-pointer items-center gap-1 whitespace-nowrap rounded-md bg-foreground/[0.045] pr-1 pl-1.5 text-muted-foreground ring-1 ring-border/70 ring-inset transition-colors hover:bg-foreground/[0.08] hover:text-foreground dark:bg-foreground/[0.07] dark:hover:bg-foreground/[0.12]"
									>
										<span aria-hidden className="text-muted-foreground/70">
											{approx}
										</span>
										<span
											ref={ghostValueRef}
											className="relative inline-flex overflow-hidden"
										>
											<AnimatePresence mode="popLayout" initial={false}>
												<motion.span
													key={suggestion.text}
													data-slot="inline-convert-suggestion-value"
													className="inline-block whitespace-pre"
													initial={
														reducedMotion
															? { opacity: 0 }
															: { opacity: 0, y: "60%", filter: "blur(2px)" }
													}
													animate={{ opacity: 1, y: 0, filter: "blur(0px)" }}
													exit={
														reducedMotion
															? { opacity: 0 }
															: { opacity: 0, y: "-60%", filter: "blur(2px)" }
													}
													transition={reducedMotion ? QUICK_FADE : ROLL_SPRING}
												>
													{suggestion.text}
												</motion.span>
											</AnimatePresence>
										</span>
										{focused ? (
											<span className="ml-0.5 inline-flex pointer-coarse:hidden items-center gap-1">
												{count > 1 ? (
													<ChevronsUpDown
														aria-hidden
														className="size-3 text-muted-foreground/60"
													/>
												) : null}
												<kbd className="inline-flex h-4.5 items-center rounded-[4px] border border-border bg-background px-1 font-medium font-sans text-[10px] text-muted-foreground leading-none shadow-[0_1px_0_var(--color-border)] dark:bg-muted">
													Tab
												</kbd>
											</span>
										) : null}
									</motion.button>
								) : null}
							</AnimatePresence>
						</span>
					</div>
				</div>
			</div>
			{hint ? (
				<p
					id={hintId}
					data-slot="inline-convert-description"
					className="text-muted-foreground text-xs"
				>
					{hint}
				</p>
			) : null}
			{suggestion && match ? (
				<span id={suggestionId} className="sr-only">
					{`Suggestion: ${suggestion.exact ? "" : "about "}${suggestion.spoken}.`}
				</span>
			) : null}
			<span aria-live="polite" className="sr-only">
				{announcement}
			</span>
		</div>
	);
}

export default InlineConvert;
