"use client";

import {
	AnimatePresence,
	animate,
	motion,
	useMotionValue,
	useReducedMotion,
	useReducedMotionConfig,
	useTransform,
} from "motion/react";
import {
	type ChangeEvent,
	type ComponentProps,
	createContext,
	type FocusEvent,
	type FormEvent,
	type KeyboardEvent,
	type MouseEvent,
	type ReactNode,
	useContext,
	useEffect,
	useId,
	useRef,
	useState,
} from "react";

import { cn } from "@/lib/utils";

/** Turns the card over. Retargets mid-flip and keeps its speed. */
const flipSpring = { type: "spring", stiffness: 150, damping: 19 } as const;
/** Moves digits apart when the grouping changes, and the outline between fields. */
const glideSpring = {
	type: "spring",
	visualDuration: 0.3,
	bounce: 0.12,
} as const;
const digitSpring = {
	type: "spring",
	visualDuration: 0.2,
	bounce: 0.25,
} as const;
const dialSpring = { type: "spring", stiffness: 60, damping: 16 } as const;
const easeOut = [0.23, 1, 0.32, 1] as const;

/** Seconds between digits that land together, on a paste or autofill. */
const CASCADE_STAGGER = 0.018;
/** How far the engraving turns for each digit, in degrees. */
const DIAL_STEP = 5;
/** Cards aren't issued for longer than this, so a later year is a typo. */
const MAX_YEARS_AHEAD = 20;

export type CardBrand =
	| "visa"
	| "mastercard"
	| "amex"
	| "discover"
	| "diners"
	| "jcb"
	| "unionpay"
	| "rupay"
	| "unknown";

export type CardField = "number" | "name" | "expiry" | "cvv";

interface BrandInfo {
	label: string;
	/** First and last prefix of each number range. The longest match wins. */
	ranges: readonly (readonly [string, string])[];
	/** Digits per group, as printed on the card. */
	groups: readonly number[];
	lengths: readonly number[];
	/** Digits in the security code. */
	code: 3 | 4;
	/** The code is printed on the front, so the card has no reason to flip. */
	codeOnFront?: boolean;
	surface: string;
}

const FOURS = [4, 4, 4, 4] as const;

const BRANDS: Record<CardBrand, BrandInfo> = {
	visa: {
		label: "Visa",
		ranges: [["4", "4"]],
		groups: FOURS,
		lengths: [16],
		code: 3,
		surface: "#1c3591",
	},
	mastercard: {
		label: "Mastercard",
		ranges: [
			["51", "55"],
			["2221", "2720"],
		],
		groups: FOURS,
		lengths: [16],
		code: 3,
		surface: "#33201c",
	},
	amex: {
		label: "American Express",
		ranges: [
			["34", "34"],
			["37", "37"],
		],
		groups: [4, 6, 5],
		lengths: [15],
		code: 4,
		codeOnFront: true,
		surface: "#17685a",
	},
	discover: {
		label: "Discover",
		ranges: [
			["6011", "6011"],
			["644", "649"],
			["65", "65"],
		],
		groups: FOURS,
		lengths: [16],
		code: 3,
		surface: "#a34717",
	},
	diners: {
		label: "Diners Club",
		ranges: [
			["300", "305"],
			["36", "36"],
			["38", "39"],
		],
		groups: [4, 6, 4],
		lengths: [14],
		code: 3,
		surface: "#46566b",
	},
	jcb: {
		label: "JCB",
		ranges: [["3528", "3589"]],
		groups: FOURS,
		lengths: [16],
		code: 3,
		surface: "#6a1f45",
	},
	unionpay: {
		label: "UnionPay",
		ranges: [
			["62", "62"],
			["8100", "8171"],
		],
		groups: FOURS,
		lengths: [16, 17, 18, 19],
		code: 3,
		surface: "#8c1c22",
	},
	rupay: {
		label: "RuPay",
		ranges: [
			["5085", "5089"],
			["606", "608"],
			["6521", "6522"],
			["8172", "8199"],
			["820", "820"],
		],
		groups: FOURS,
		lengths: [16],
		code: 3,
		surface: "#0f4d63",
	},
	unknown: {
		label: "Card",
		ranges: [],
		groups: FOURS,
		lengths: [12, 13, 14, 15, 16, 17, 18, 19],
		code: 3,
		surface: "#2d2e34",
	},
};

const longestOf = ({ lengths }: BrandInfo) => lengths[lengths.length - 1];

const toDigits = (text: string) => text.replace(/\D/g, "");

/** Reads the brand from the first digits. Good for display, not for routing a payment. */
export function detectCardBrand(number: string): CardBrand {
	const digits = toDigits(number);
	let found: CardBrand = "unknown";
	let longest = 0;
	for (const brand of Object.keys(BRANDS) as CardBrand[]) {
		for (const [from, to] of BRANDS[brand].ranges) {
			const prefix = digits.slice(0, from.length);
			if (prefix.length < from.length || from.length <= longest) continue;
			if (prefix >= from && prefix <= to) {
				found = brand;
				longest = from.length;
			}
		}
	}
	return found;
}

/** The Luhn checksum: catches a wrong digit and most swapped neighbours. */
function passesLuhn(digits: string) {
	let sum = 0;
	for (let index = 0; index < digits.length; index++) {
		const digit = Number(digits[digits.length - 1 - index]);
		const doubled = index % 2 ? digit * 2 : digit;
		sum += doubled > 9 ? doubled - 9 : doubled;
	}
	return sum % 10 === 0;
}

/** Whether a gap comes before the digit at `index`. */
function startsGroup(index: number, groups: readonly number[]) {
	let edge = 0;
	for (const size of groups) {
		edge += size;
		if (index === edge) return true;
	}
	return false;
}

function formatNumber(digits: string) {
	const { groups } = BRANDS[detectCardBrand(digits)];
	let text = "";
	for (let index = 0; index < digits.length; index++) {
		if (startsGroup(index, groups)) text += " ";
		text += digits[index];
	}
	return text;
}

/**
 * Turns whatever was typed, pasted or autofilled into MM/YY: `5` is May,
 * `1/27` is January, and both `12/2027` and `2027-12` lose the century.
 */
function formatExpiry(text: string, edit?: "delete" | "insert-before-end") {
	const deleting = edit === "delete";
	const iso = /^\s*20(\d\d)\D+(\d{1,2})\s*$/.exec(text);
	if (iso) return `${iso[2].padStart(2, "0")}/${iso[1]}`;

	const split = /^\D*(\d{1,2})\D+(.*)$/.exec(text);
	const digits = toDigits(text);
	let month = split ? split[1] : digits.slice(0, 2);
	let year = split ? toDigits(split[2]) : digits.slice(2);
	if (!deleting) {
		// A 1 typed over the month of a full date may still become 10, 11 or 12.
		const done = month > "1" || (split && edit !== "insert-before-end");
		if (month.length === 1 && done) month = `0${month}`;
		else if (!split && month > "12") {
			year = month[1] + year;
			month = `0${month[0]}`;
		}
	}
	// "20" may be the start of a full year, so it can go on to four digits.
	if (year.startsWith("20") && year.length > 2) {
		year = year.length >= 4 ? year.slice(2, 4) : year;
	} else {
		year = year.slice(0, 2);
	}
	if (year) return `${month}/${year}`;
	return month.length === 2 && !deleting ? `${month}/` : month;
}

export interface CardDetails {
	/** Digits only. */
	number: string;
	name: string;
	/** MM/YY. */
	expiry: string;
	cvv: string;
}

export interface CardProblem {
	field: CardField;
	reason: "empty" | "incomplete" | "invalid" | "expired";
}

const EMPTY: CardDetails = { number: "", name: "", expiry: "", cvv: "" };
const FIELDS: readonly CardField[] = ["number", "name", "expiry", "cvv"];

function findProblem(card: CardDetails, field: CardField): CardProblem | null {
	const text = card[field].trim();
	if (!text) return { field, reason: "empty" };
	const brand = detectCardBrand(card.number);
	const { lengths, code } = BRANDS[brand];

	if (field === "number") {
		if (text.length < lengths[0]) return { field, reason: "incomplete" };
		if (!lengths.includes(text.length) || !passesLuhn(text))
			return { field, reason: "invalid" };
	}
	if (field === "expiry") {
		if (!/^\d\d\/\d\d$/.test(text)) return { field, reason: "incomplete" };
		const month = Number(text.slice(0, 2));
		const year = 2000 + Number(text.slice(3));
		const now = new Date();
		if (month < 1 || month > 12) return { field, reason: "invalid" };
		if (year > now.getFullYear() + MAX_YEARS_AHEAD)
			return { field, reason: "invalid" };
		// A card is good through the last day of its month.
		if (year * 12 + month < now.getFullYear() * 12 + now.getMonth() + 1)
			return { field, reason: "expired" };
	}
	if (field === "cvv") {
		if (text.length < code) return { field, reason: "incomplete" };
		if (text.length > code && brand !== "unknown")
			return { field, reason: "invalid" };
	}
	return null;
}

function defaultMessage({ field, reason }: CardProblem) {
	switch (field) {
		case "number":
			if (reason === "empty") return "Enter the card number";
			return reason === "incomplete"
				? "This number is too short"
				: "Check this number for a typo";
		case "name":
			return "Enter the name on the card";
		case "expiry":
			if (reason === "expired") return "This card has expired";
			return reason === "invalid" ? "Check this date" : "Enter it as MM/YY";
		case "cvv":
			if (reason === "empty") return "Enter the code";
			return reason === "incomplete"
				? "The code is too short"
				: "The code is too long";
	}
}

function useReduceMotion() {
	const system = useReducedMotion();
	const config = useReducedMotionConfig();
	return Boolean(system || config);
}

/* -------------------------------------------------------------------------- */
/* The card                                                                   */
/* -------------------------------------------------------------------------- */

/** One closed, eight-lobed line. Copies of it, turned a little, weave the engraving. */
const ENGRAVING = (() => {
	const points = Array.from({ length: 64 }, (_, index) => {
		const angle = (index / 64) * Math.PI * 2;
		const radius = 63 + 33 * Math.cos(angle * 8);
		return [Math.cos(angle) * radius, Math.sin(angle) * radius] as const;
	});
	const middle = (from: number, to: number) => {
		const [a, b] = [points[from % 64], points[to % 64]];
		return `${((a[0] + b[0]) / 2).toFixed(1)} ${((a[1] + b[1]) / 2).toFixed(1)}`;
	};
	return `M${middle(63, 0)}${points
		.map(
			([x, y], index) =>
				`Q${x.toFixed(1)} ${y.toFixed(1)} ${middle(index, index + 1)}`,
		)
		.join("")}Z`;
})();
const ENGRAVING_COPIES = [0, 5, 10, 15, 20, 25, 30, 35, 40];

function Engraving({ className }: { className?: string }) {
	const id = useId();
	return (
		<svg
			viewBox="-100 -100 200 200"
			aria-hidden="true"
			className={cn("size-full fill-none stroke-white", className)}
		>
			<defs>
				<path id={id} d={ENGRAVING} />
			</defs>
			{ENGRAVING_COPIES.map((turn) => (
				<use
					key={turn}
					href={`#${id}`}
					transform={`rotate(${turn})`}
					strokeWidth={0.35}
				/>
			))}
		</svg>
	);
}

/** Lettering for brands without a drawn mark. Pass `logo` to use the official one. */
function Wordmark({ children }: { children: string }) {
	return (
		<span className="font-bold font-sans text-[5.4cqw] italic leading-none tracking-[-0.02em]">
			{children}
		</span>
	);
}

const BRAND_MARKS: Record<CardBrand, ReactNode> = {
	visa: (
		<svg
			viewBox="0 8 24 8"
			aria-hidden="true"
			className="h-[5.6cqw] fill-current"
		>
			<path d="M9.112 8.262L5.97 15.758H3.92L2.374 9.775c-.094-.368-.175-.503-.461-.658C1.447 8.864.677 8.627 0 8.479l.046-.217h3.3a.904.904 0 01.894.764l.817 4.338 2.018-5.102zm8.033 5.049c.008-1.979-2.736-2.088-2.717-2.972.006-.269.262-.555.822-.628a3.66 3.66 0 011.913.336l.34-1.59a5.207 5.207 0 00-1.814-.333c-1.917 0-3.266 1.02-3.278 2.479-.012 1.079.963 1.68 1.698 2.04.756.367 1.01.603 1.006.931-.005.504-.602.725-1.16.734-.975.015-1.54-.263-1.992-.473l-.351 1.642c.453.208 1.289.39 2.156.398 2.037 0 3.37-1.006 3.377-2.564m5.061 2.447H24l-1.565-7.496h-1.656a.883.883 0 00-.826.55l-2.909 6.946h2.036l.405-1.12h2.488zm-2.163-2.656l1.02-2.815.588 2.815zm-8.16-4.84l-1.603 7.496H8.34l1.605-7.496z" />
		</svg>
	),
	mastercard: (
		<svg viewBox="0 0 38 24" aria-hidden="true" className="h-[9cqw]">
			<circle cx="12" cy="12" r="12" fill="#eb001b" />
			<circle cx="26" cy="12" r="12" fill="#f79e1b" />
			<path
				d="M19 2.25a12 12 0 0 1 0 19.5 12 12 0 0 1 0-19.5Z"
				fill="#ff5f00"
			/>
		</svg>
	),
	amex: <Wordmark>AMEX</Wordmark>,
	discover: <Wordmark>Discover</Wordmark>,
	diners: <Wordmark>Diners Club</Wordmark>,
	jcb: <Wordmark>JCB</Wordmark>,
	unionpay: <Wordmark>UnionPay</Wordmark>,
	rupay: <Wordmark>RuPay</Wordmark>,
	unknown: null,
};

type SlotChar = string | null | "hidden";

/** One character of the card. A digit rises into its dot's place and drops out again. */
function Slot({ char, delay = 0 }: { char: SlotChar; delay?: number }) {
	const reduceMotion = useReduceMotion();
	const digit = char !== null && char !== "hidden";
	const away = { opacity: 0, y: digit && !reduceMotion ? "0.42em" : "0em" };

	return (
		<AnimatePresence initial={false}>
			<motion.span
				key={char ?? "empty"}
				data-char={digit ? char : undefined}
				initial={away}
				animate={{
					opacity: char === null ? 0.4 : 1,
					y: "0em",
					transition: { ...digitSpring, delay },
				}}
				exit={{ ...away, transition: { duration: 0.1, delay } }}
				className="absolute inset-0 text-center"
			>
				{digit ? char : "•"}
			</motion.span>
		</AnimatePresence>
	);
}

/** Counts a run of digits that arrived together, so they land one after another. */
function useCascade(text: string) {
	const [seen, setSeen] = useState({ text, from: 0, many: false });
	if (seen.text !== text) {
		let from = 0;
		while (from < text.length && text[from] === seen.text[from]) from++;
		setSeen({ text, from, many: text.length - from > 2 });
	}
	return (index: number) =>
		seen.many && index > seen.from ? (index - seen.from) * CASCADE_STAGGER : 0;
}

/** Colors spread from the brand's corner, over the ones they replace. */
function Surface({ color }: { color: string }) {
	const reduceMotion = useReduceMotion();
	const [layers, setLayers] = useState([{ id: 0, color }]);
	const top = layers[layers.length - 1];
	if (top.color !== color) {
		setLayers([...layers.slice(-2), { id: top.id + 1, color }]);
	}
	const covered = { opacity: 1, clipPath: "circle(135% at 86% 16%)" };

	return layers.map((layer) => (
		<motion.div
			key={layer.id}
			data-slot="payment-card-surface"
			initial={
				layer.id === 0
					? false
					: reduceMotion
						? { ...covered, opacity: 0 }
						: { ...covered, clipPath: "circle(0% at 86% 16%)" }
			}
			animate={covered}
			transition={{ duration: reduceMotion ? 0.2 : 0.65, ease: easeOut }}
			onAnimationComplete={() =>
				setLayers((current) => current.filter(({ id }) => id >= layer.id))
			}
			style={{
				backgroundImage: `linear-gradient(150deg, color-mix(in oklab, ${layer.color} 86%, white), ${layer.color} 45%, color-mix(in oklab, ${layer.color} 78%, black))`,
			}}
			className="absolute inset-0"
		/>
	));
}

/** Where the outline sits for each field, in percent of the card. */
const OUTLINES: Record<CardField, Record<string, string>> = {
	number: { left: "4%", top: "49%", width: "92%", height: "17.5%" },
	name: { left: "4%", top: "73%", width: "66%", height: "21%" },
	expiry: { left: "75%", top: "73%", width: "21%", height: "21%" },
	cvv: { left: "78%", top: "30%", width: "18%", height: "16%" },
};

function Outline({ field }: { field: CardField | null }) {
	const reduceMotion = useReduceMotion();
	const [shown, setShown] = useState({
		field,
		place: field ?? "number",
		glide: false,
	});
	if (shown.field !== field) {
		setShown({
			field,
			place: field ?? shown.place,
			// Coming from another field it travels. Coming from nowhere it appears.
			glide: field !== null && shown.field !== null,
		});
	}

	return (
		<motion.div
			data-slot="payment-card-outline"
			data-field={field ?? undefined}
			initial={false}
			animate={{ ...OUTLINES[shown.place], opacity: field ? 1 : 0 }}
			transition={{
				...(shown.glide && !reduceMotion ? glideSpring : { duration: 0 }),
				opacity: { duration: 0.15 },
			}}
			className="pointer-events-none absolute rounded-[2.2cqw] border-[max(1px,0.4cqw)] border-white/65 bg-white/8"
		/>
	);
}

function Chip() {
	return (
		<svg
			viewBox="0 0 44 34"
			aria-hidden="true"
			className="absolute top-[27.5%] left-[7%] h-[9.6cqw]"
		>
			<rect width="44" height="34" rx="6.5" fill="#dcc48c" />
			<path
				d="M0 11.5h13.5M0 22.5h13.5M30.5 11.5H44M30.5 22.5H44M22 0v7.5M22 26.5V34M19 7.5h6a5.5 5.5 0 0 1 5.5 5.5v8a5.5 5.5 0 0 1-5.5 5.5h-6a5.5 5.5 0 0 1-5.5-5.5v-8A5.5 5.5 0 0 1 19 7.5Z"
				fill="none"
				stroke="#80683a"
				strokeWidth="1.2"
			/>
		</svg>
	);
}

/**
 * A turned pose for one side. Each side turns by itself, with its own
 * perspective, so no parent needs `preserve-3d` and nothing can flatten it.
 */
function pose(turn: number, side: "front" | "back", flat: boolean) {
	const moving = turn !== 0 && turn !== 1;
	const angle = side === "front" ? turn * 180 : turn * 180 - 180;
	const lift = Math.sin(Math.min(Math.max(turn, 0), 1) * Math.PI);
	if (flat && moving) {
		return {
			transform: "none",
			visibility: "visible",
			opacity: side === "front" ? 1 : turn,
		};
	}
	return {
		transform: `perspective(260cqw) rotateX(${(lift * 5).toFixed(2)}deg) rotateY(${angle.toFixed(2)}deg) scale(${(1 + lift * 0.035).toFixed(4)})`,
		visibility: turn < 0.5 === (side === "front") ? "visible" : "hidden",
		opacity: 1,
	};
}

export interface PaymentCardProps
	extends Omit<ComponentProps<"div">, "children"> {
	/** Card number. Spaces are ignored, and it can be incomplete. */
	number?: string;
	/** Shows only these last digits, for a saved card. Set `brand` with it. */
	last4?: string;
	name?: string;
	/** MM/YY. */
	expiry?: string;
	/** Security code. */
	cvv?: string;
	/** Read from `number` when left out. */
	brand?: CardBrand;
	/** Shows the back. */
	flipped?: boolean;
	/** Outlines one field on the card. */
	highlight?: CardField | null;
	/** Hides all but the last four digits, and the security code. */
	mask?: boolean;
	/** Top left corner: a bank's name or logo. */
	issuer?: ReactNode;
	/** Replaces the brand's mark. */
	logo?: ReactNode;
	/** Any CSS color for the card. Defaults to one per brand. */
	color?: string;
	/** Printed where the name goes until there is one. */
	namePlaceholder?: string;
	/** Small print above the expiry date. */
	expiryLabel?: string;
	/** Small print above the name. */
	nameLabel?: string;
	/** Called with the field under the pointer when the card is clicked. */
	onFieldClick?: (field: CardField) => void;
}

/** The card by itself. It draws what it is given and has no inputs. */
export function PaymentCard({
	number = "",
	last4,
	name = "",
	expiry = "",
	cvv = "",
	brand: brandProp,
	flipped = false,
	highlight = null,
	mask = false,
	issuer,
	logo,
	color,
	namePlaceholder = "Full name",
	expiryLabel = "Expires",
	nameLabel = "Cardholder",
	onFieldClick,
	onClick,
	onMouseDown,
	className,
	...props
}: PaymentCardProps) {
	const digits = toDigits(number);
	const brand = brandProp ?? detectCardBrand(digits);
	const info = BRANDS[brand];
	const reduceMotion = useReduceMotion();

	const slots = Math.max(
		info.groups.reduce((sum, size) => sum + size, 0),
		digits.length,
	);
	const numberAt = (index: number): SlotChar => {
		if (last4 !== undefined) {
			return last4[index - slots + last4.length] ?? "hidden";
		}
		const digit = digits[index] ?? null;
		return digit && mask && index < digits.length - 4 ? "hidden" : digit;
	};
	const codeAt = (index: number): SlotChar => {
		const digit = cvv[index] ?? null;
		return digit && mask ? "hidden" : digit;
	};
	const numberDelay = useCascade(digits);
	const ending = last4 ?? (digits.length > 11 ? digits.slice(-4) : "");

	// Each digit's place, in digit widths, with a narrower step between groups.
	const places: number[] = [];
	let gaps = 0;
	for (let index = 0; index < slots; index++) {
		if (startsGroup(index, info.groups)) gaps += 0.8;
		places.push(index + gaps);
	}
	const columns = slots + gaps;

	const turn = useMotionValue(flipped ? 1 : 0);
	useEffect(() => {
		const controls = animate(
			turn,
			flipped ? 1 : 0,
			reduceMotion ? { duration: 0.2, ease: "linear" } : flipSpring,
		);
		return () => controls.stop();
	}, [flipped, reduceMotion, turn]);
	const front = useTransform(turn, (at) => pose(at, "front", reduceMotion));
	const back = useTransform(turn, (at) => pose(at, "back", reduceMotion));
	const frontStyle = {
		transform: useTransform(front, (at) => at.transform),
		visibility: useTransform(front, (at) => at.visibility as "visible"),
		opacity: useTransform(front, (at) => at.opacity),
	};
	const backStyle = {
		transform: useTransform(back, (at) => at.transform),
		visibility: useTransform(back, (at) => at.visibility as "visible"),
		opacity: useTransform(back, (at) => at.opacity),
	};
	/** Light that crosses the face as it turns away from you. */
	const glare = useTransform(turn, (at) =>
		// Rounded, or the server and the browser disagree on what zero is.
		reduceMotion
			? 0
			: Number((Math.max(Math.sin(at * Math.PI), 0) * 0.3).toFixed(3)),
	);

	// The engraving turns like a dial, one notch per digit.
	const filled = digits.length + cvv.length;
	const dial = useMotionValue(filled * DIAL_STEP);
	const counterDial = useTransform(dial, (at) => -at);
	useEffect(() => {
		if (reduceMotion) return;
		const controls = animate(dial, filled * DIAL_STEP, dialSpring);
		return () => controls.stop();
	}, [dial, filled, reduceMotion]);

	const surface = color ?? info.surface;
	const mark = (
		<AnimatePresence initial={false}>
			<motion.div
				key={logo ? "logo" : brand}
				data-slot="payment-card-brand"
				initial={{ opacity: 0, scale: reduceMotion ? 1 : 0.9 }}
				animate={{ opacity: 1, scale: 1 }}
				exit={{ opacity: 0, transition: { duration: 0.1 } }}
				transition={{ duration: 0.3, ease: easeOut }}
				className="absolute inset-0 flex origin-right items-center justify-end"
			>
				{logo ?? BRAND_MARKS[brand]}
			</motion.div>
		</AnimatePresence>
	);
	const face =
		"absolute inset-0 overflow-hidden rounded-[4.6cqw] text-white shadow-[0_1cqw_2cqw_-0.6cqw_rgb(0_0_0/0.28),0_5cqw_8cqw_-4cqw_rgb(0_0_0/0.4)] will-change-transform";
	const rim =
		"pointer-events-none absolute inset-0 rounded-[inherit] shadow-[inset_0_0_0_max(1px,0.25cqw)_rgb(255_255_255/0.14)]";
	const code = (
		<span className="flex font-mono text-[4.6cqw] leading-none">
			{Array.from({ length: Math.max(info.code, cvv.length) }, (_, index) => (
				<span key={index} className="relative h-[1em] w-[1.05ch]">
					<Slot char={codeAt(index)} />
				</span>
			))}
		</span>
	);

	return (
		<div
			role="img"
			aria-label={[
				info.label,
				ending && `ending in ${ending}`,
				expiry.length === 5 && `expires ${expiry}`,
			]
				.filter(Boolean)
				.join(", ")}
			// The number is plain text here, so keep it out of session recordings.
			data-private=""
			data-hj-suppress=""
			data-sentry-mask=""
			data-clarity-mask="true"
			translate="no"
			dir="ltr"
			{...props}
			data-slot="payment-card"
			data-brand={brand}
			data-flipped={flipped || undefined}
			onMouseDown={(event) => {
				onMouseDown?.(event);
				// Keeps focus where it is until the click picks a field.
				if (onFieldClick) event.preventDefault();
			}}
			onClick={(event: MouseEvent<HTMLDivElement>) => {
				onClick?.(event);
				const part = (event.target as Element).closest<HTMLElement>(
					"[data-card-field]",
				);
				if (part) onFieldClick?.(part.dataset.cardField as CardField);
			}}
			className={cn(
				"ph-no-capture @container relative isolate aspect-[1.586] w-full select-none",
				onFieldClick && "[&_[data-card-field]]:cursor-text",
				className,
			)}
		>
			<motion.div
				data-slot="payment-card-front"
				style={frontStyle}
				className={face}
			>
				<Surface color={surface} />
				<div className="absolute top-[-30%] right-[-22%] aspect-square w-[86%] opacity-30">
					<motion.div style={{ rotate: dial }} className="size-full">
						<Engraving />
					</motion.div>
				</div>
				<div className="absolute top-[7%] right-[-1%] aspect-square w-[44%] opacity-25">
					<motion.div style={{ rotate: counterDial }} className="size-full">
						<Engraving />
					</motion.div>
				</div>

				<div className="absolute top-[8.5%] left-[7%] flex h-[9cqw] max-w-[55%] items-center truncate font-medium text-[4.6cqw] tracking-[-0.01em]">
					{issuer}
				</div>
				<div className="absolute top-[8.5%] right-[7%] h-[9cqw] w-[35%]">
					{mark}
				</div>
				<Chip />

				{info.codeOnFront ? (
					<div
						data-card-field="cvv"
						className="absolute top-[30%] right-[4%] flex h-[16%] w-[18%] items-center justify-center"
					>
						{code}
					</div>
				) : null}

				<div
					data-slot="payment-card-number"
					data-card-field="number"
					style={{ fontSize: `${Math.min(7.1, 142 / columns).toFixed(2)}cqw` }}
					className="absolute inset-x-[4%] top-[49%] h-[17.5%] font-mono tabular-nums"
				>
					<div className="absolute top-1/2 left-[3.2cqw] h-[1em] -translate-y-1/2 leading-none [text-shadow:0_0.4cqw_0.6cqw_rgb(0_0_0/0.3)]">
						{places.map((place, index) => (
							<motion.span
								key={index}
								initial={false}
								animate={{ x: `${place}ch` }}
								transition={reduceMotion ? { duration: 0 } : glideSpring}
								className="absolute top-0 left-0 h-[1em] w-[1ch]"
							>
								<Slot char={numberAt(index)} delay={numberDelay(index)} />
							</motion.span>
						))}
					</div>
				</div>

				<div
					data-card-field="name"
					className="absolute top-[73%] left-[4%] flex h-[21%] w-[66%] flex-col justify-center gap-[1.3cqw] px-[3cqw]"
				>
					<span className="text-[2.9cqw] text-white/75 leading-none">
						{nameLabel}
					</span>
					<span
						data-slot="payment-card-name"
						className={cn(
							"truncate font-medium text-[4.4cqw] leading-[1.2] transition-opacity duration-150",
							!name.trim() && "opacity-55",
						)}
					>
						{name.trim() || namePlaceholder}
					</span>
				</div>
				<div
					data-card-field="expiry"
					className="absolute top-[73%] left-[75%] flex h-[21%] w-[21%] flex-col justify-center gap-[1.3cqw] px-[3cqw]"
				>
					<span className="whitespace-nowrap text-[2.9cqw] text-white/75 leading-none">
						{expiryLabel}
					</span>
					<span
						data-slot="payment-card-expiry"
						className="flex font-mono text-[4.4cqw] leading-[1.2]"
					>
						{[0, 1, 2, 3, 4].map((index) => (
							<span key={index} className="relative h-[1.2em] w-[1ch]">
								{index === 2 ? (
									<span className={cn(expiry.length < 3 && "opacity-40")}>
										/
									</span>
								) : (
									<Slot char={expiry[index] ?? null} />
								)}
							</span>
						))}
					</span>
				</div>

				<Outline
					field={
						highlight === "cvv" && !info.codeOnFront
							? null
							: (highlight ?? null)
					}
				/>
				<motion.div
					style={{ opacity: glare }}
					className="pointer-events-none absolute inset-0 bg-linear-100 from-20% from-transparent via-50% via-white to-80% to-transparent"
				/>
				<div className={rim} />
			</motion.div>

			<motion.div
				data-slot="payment-card-back"
				style={backStyle}
				className={face}
			>
				<Surface color={surface} />
				<div className="absolute inset-x-0 top-[11%] h-[19%] bg-black/80" />
				<div
					data-card-field="cvv"
					className="absolute inset-x-[7%] top-[41%] flex h-[17%] items-stretch"
				>
					<div className="flex-1 rounded-l-[1.2cqw] bg-[repeating-linear-gradient(-45deg,#eeece4_0_1.2cqw,#dfdccf_1.2cqw_2.4cqw)]" />
					<div className="flex w-[24%] items-center justify-center rounded-r-[1.2cqw] bg-white text-neutral-900">
						{code}
					</div>
					<div
						data-slot="payment-card-code-outline"
						className={cn(
							"pointer-events-none absolute -inset-y-[1.4cqw] -right-[1.4cqw] w-[calc(24%+2.8cqw)] rounded-[2.2cqw] border-[max(1px,0.4cqw)] border-white/65 transition-opacity duration-150",
							highlight === "cvv" ? "opacity-100" : "opacity-0",
						)}
					/>
				</div>
				<div className="absolute bottom-[8.5%] left-[7%] flex h-[9cqw] items-center font-mono text-[4.4cqw]">
					{ending ? `•••• ${ending}` : null}
				</div>
				<div className="absolute right-[7%] bottom-[8.5%] h-[9cqw] w-[35%]">
					{mark}
				</div>
				<motion.div
					style={{ opacity: glare }}
					className="pointer-events-none absolute inset-0 bg-linear-80 from-20% from-transparent via-50% via-white to-80% to-transparent"
				/>
				<div className={rim} />
			</motion.div>
		</div>
	);
}

/* -------------------------------------------------------------------------- */
/* The form                                                                   */
/* -------------------------------------------------------------------------- */

export interface CardStatus {
	brand: CardBrand;
	/** Every field in the layout is filled in and passes its check. */
	complete: boolean;
}

interface CardFormOptions {
	/** Controlled details. */
	value?: CardDetails;
	/** Initial details when uncontrolled. */
	defaultValue?: Partial<CardDetails>;
	/** Called on every edit, with the brand and whether all fields in the layout are valid. */
	onValueChange?: (value: CardDetails, status: CardStatus) => void;
	/** Words for a problem, to translate or rephrase it. */
	getMessage?: (problem: CardProblem) => string;
	/** Moves on once the date is valid, or the number is valid and as long as its brand allows. */
	autoAdvance?: boolean;
	disabled?: boolean;
}

interface CardFormState {
	card: CardDetails;
	brand: CardBrand;
	active: CardField | null;
	disabled: boolean;
	id: string;
	/** The message to show under a field, if it is time to show one. */
	errorOf: (field: CardField) => string | null;
	/** The message that blocks a submit, shown or not. */
	blockerOf: (field: CardField) => string;
	focus: (field: CardField) => void;
	register: (field: CardField, node: HTMLInputElement | null) => void;
	onEdit: (event: ChangeEvent<HTMLInputElement>, field: CardField) => void;
	onFieldFocus: (field: CardField) => void;
	onFieldBlur: (event: FocusEvent<HTMLInputElement>, field: CardField) => void;
	onFieldInvalid: (
		event: FormEvent<HTMLInputElement>,
		field: CardField,
	) => void;
	announcement: string;
}

const CardFormContext = createContext<CardFormState | null>(null);

function useCardFormContext(part: string) {
	const context = useContext(CardFormContext);
	if (!context) {
		throw new Error(
			`${part} must be used inside CardFlipForm or CardFlipFields.`,
		);
	}
	return context;
}

function statusOf(card: CardDetails, fields: readonly CardField[]): CardStatus {
	return {
		brand: detectCardBrand(card.number),
		complete: fields.every((field) => !findProblem(card, field)),
	};
}

/** What the input shows for a value. Only the number is stored without spaces. */
const display = (field: CardField, text: string) =>
	field === "number" ? formatNumber(text) : text;

function useCardForm({
	value,
	defaultValue,
	onValueChange,
	getMessage = defaultMessage,
	autoAdvance = false,
	disabled = false,
}: CardFormOptions): CardFormState {
	const id = useId();
	const [internal, setInternal] = useState<CardDetails>({
		...EMPTY,
		...defaultValue,
	});
	const given = value ?? internal;
	const card = { ...given, number: toDigits(given.number) };
	const [active, setActive] = useState<CardField | null>(null);
	const [shown, setShown] = useState<Partial<Record<CardField, boolean>>>({});
	const [announcement, setAnnouncement] = useState("");
	const inputs = useRef<Partial<Record<CardField, HTMLInputElement | null>>>(
		{},
	);

	/** The fields this layout has. It may leave some out. */
	const rendered = () =>
		FIELDS.filter((field) => inputs.current[field]?.isConnected);

	// Autofill edits several fields before the next render, so build on the latest.
	const latest = useRef(card);
	useEffect(() => {
		latest.current = card;
	});

	const update = (field: CardField, text: string) => {
		if (latest.current[field] === text) return;
		const next = { ...latest.current, [field]: text };
		const status = statusOf(next, rendered());
		if (
			status.brand !== "unknown" &&
			status.brand !== detectCardBrand(latest.current.number)
		) {
			setAnnouncement(BRANDS[status.brand].label);
		}
		latest.current = next;
		setInternal(next);
		// Quiet while you type. The check runs again when you leave the field.
		setShown((current) => ({ ...current, [field]: false }));
		onValueChange?.(next, status);
	};

	const messageOf = (field: CardField) => {
		const problem = findProblem(card, field);
		return problem ? getMessage(problem) : null;
	};

	const onEdit = (event: ChangeEvent<HTMLInputElement>, field: CardField) => {
		const input = event.currentTarget;
		if (field === "name") {
			update(field, input.value);
			return;
		}
		const { inputType = "", data } = event.nativeEvent as InputEvent;
		const typed = input.value;
		const caret = input.selectionStart ?? typed.length;
		const typedDigits = toDigits(typed);
		const typedBrand =
			BRANDS[
				detectCardBrand(
					field === "number" ? typedDigits : latest.current.number,
				)
			];

		let text: string;
		if (field === "expiry") {
			const date = latest.current.expiry;
			const inserting = inputType.startsWith("insert") && caret < typed.length;
			if (
				inserting &&
				/^\d\d\/\d\d$/.test(date) &&
				typed.length === date.length + 1
			) {
				// Full: one more in the middle would push a digit out of the year.
				input.value = date;
				input.setSelectionRange(caret - 1, caret - 1);
				return;
			}
			const inside = inserting ? "insert-before-end" : undefined;
			text = formatExpiry(
				typed,
				inputType.startsWith("delete") ? "delete" : inside,
			);
		} else {
			const max =
				field === "number"
					? longestOf(typedBrand)
					: detectCardBrand(latest.current.number) === "unknown"
						? 4
						: typedBrand.code;
			text = typedDigits.slice(0, max);
			if (typedDigits.length > max && data?.length === 1) {
				// Full: turn the extra digit away instead of pushing out the last one.
				input.value = display(field, latest.current[field]);
				input.setSelectionRange(caret - 1, caret - 1);
				return;
			}
		}

		const formatted = display(field, text);
		let position = formatted.length;
		if (caret < typed.length) {
			// Stay behind the same digit, wherever the spaces went.
			let ahead = toDigits(typed.slice(0, caret)).length;
			// A month that was given its zero has one more digit to pass.
			if (field === "expiry" && /^[2-9]/.test(typed) && text[0] === "0") {
				ahead++;
			}
			position = 0;
			while (ahead > 0 && position < formatted.length) {
				if (/\d/.test(formatted[position])) ahead--;
				position++;
			}
		}
		input.value = formatted;
		// Safari moves focus to an input whose selection is set.
		if (document.activeElement === input) {
			input.setSelectionRange(position, position);
		}
		update(field, text);

		if (
			autoAdvance &&
			field !== "cvv" &&
			position === formatted.length &&
			inputType.startsWith("insert") &&
			!findProblem(latest.current, field) &&
			// Part of a longer number can pass the checksum by chance.
			(field !== "number" || text.length === longestOf(typedBrand))
		) {
			const next = rendered().find(
				(name) =>
					FIELDS.indexOf(name) > FIELDS.indexOf(field) && !latest.current[name],
			);
			if (next) inputs.current[next]?.focus();
		}
	};

	// A native reset empties the inputs without telling React.
	const reset = useRef(() => {});
	useEffect(() => {
		reset.current = () => {
			setShown({});
			if (value !== undefined) return;
			const next = { ...EMPTY, ...defaultValue };
			latest.current = next;
			setInternal(next);
			onValueChange?.(next, statusOf(next, rendered()));
		};
	});
	useEffect(() => {
		const onReset = (event: Event) => {
			const form = Object.values(inputs.current).find(Boolean)?.form;
			if (form && event.target === form) reset.current();
		};
		document.addEventListener("reset", onReset);
		return () => document.removeEventListener("reset", onReset);
	}, []);

	return {
		card,
		brand: detectCardBrand(card.number),
		active,
		disabled,
		id,
		announcement,
		errorOf: (field) => (shown[field] ? messageOf(field) : null),
		blockerOf: (field) => messageOf(field) ?? "",
		focus: (field) => inputs.current[field]?.focus(),
		register: (field, node) => {
			inputs.current[field] = node;
		},
		onEdit,
		onFieldFocus: setActive,
		onFieldBlur: (event, field) => {
			// Another window took over, maybe to look the number up. Hold the pose.
			if (document.activeElement === event.currentTarget) return;
			setActive(null);
			if (field === "expiry") {
				update(field, formatExpiry(latest.current.expiry));
			}
			if (!latest.current[field].trim()) return;
			const problem = findProblem(latest.current, field);
			if (!problem) return;
			setShown((current) => ({ ...current, [field]: true }));
			setAnnouncement(getMessage(problem));
		},
		onFieldInvalid: (event, field) => {
			// Our own message replaces the browser's bubble, so moving focus is ours too.
			event.preventDefault();
			setShown((current) => ({ ...current, [field]: true }));
			const input = event.currentTarget;
			const first = Array.from(input.form?.elements ?? []).find(
				(element) =>
					element instanceof HTMLElement &&
					element.matches(":invalid:not(fieldset)"),
			);
			if (first === input) input.focus();
		},
	};
}

export interface CardFlipCardProps
	extends Omit<
		PaymentCardProps,
		| "number"
		| "last4"
		| "name"
		| "expiry"
		| "cvv"
		| "brand"
		| "flipped"
		| "highlight"
		| "onFieldClick"
	> {
	/** Hides all but the last four digits once you leave the number field. */
	mask?: boolean;
}

/** The live card. Click a part of it to edit that field. */
export function CardFlipCard({ mask = false, ...props }: CardFlipCardProps) {
	const { card, brand, active, disabled, focus } =
		useCardFormContext("CardFlipCard");

	return (
		<PaymentCard
			// The inputs say all of this already.
			aria-hidden
			{...props}
			{...card}
			brand={brand}
			mask={mask && active !== "number"}
			highlight={active}
			flipped={active === "cvv" && !BRANDS[brand].codeOnFront}
			onFieldClick={disabled ? undefined : focus}
		/>
	);
}

export interface CardFlipFieldProps
	extends Omit<
		ComponentProps<"input">,
		"value" | "defaultValue" | "onChange" | "type"
	> {
	label?: ReactNode;
	/** Keeps the label for screen readers only. */
	hideLabel?: boolean;
	/** Classes for the input. `className` goes on the field around it. */
	inputClassName?: string;
}

function CardFlipField({
	field,
	part,
	label,
	hideLabel = false,
	className,
	inputClassName,
	id: idProp,
	ref,
	disabled,
	onFocus,
	onBlur,
	onKeyDown,
	onInvalid,
	"aria-describedby": describedBy,
	...props
}: CardFlipFieldProps & { field: CardField; part: string }) {
	const form = useCardFormContext(part);
	const input = useRef<HTMLInputElement>(null);
	const id = idProp ?? `${form.id}-${field}`;
	const messageId = `${form.id}-${field}-message`;
	const error = form.errorOf(field);

	// Lets any form around the fields block a submit the native way.
	useEffect(() => {
		input.current?.setCustomValidity(form.blockerOf(field));
	});

	const handleKeyDown = (event: KeyboardEvent<HTMLInputElement>) => {
		onKeyDown?.(event);
		if (event.defaultPrevented) return;
		if (event.key !== "Backspace" && event.key !== "Delete") return;
		// Step over a space or the slash, so the key deletes the digit behind it.
		const {
			selectionStart: start,
			selectionEnd: end,
			value,
		} = event.currentTarget;
		if (start === null || start !== end) return;
		const back = event.key === "Backspace";
		// Backspace already gets past a slash, because the date puts it back.
		const gap =
			field === "number" ? " " : field === "expiry" && !back ? "/" : null;
		if (value[back ? start - 1 : start] !== gap) return;
		const next = back ? start - 1 : start + 1;
		event.currentTarget.setSelectionRange(next, next);
	};

	return (
		<div
			data-slot="card-flip-field"
			data-field={field}
			className={cn("flex min-w-0 flex-col", className)}
		>
			<label
				htmlFor={id}
				className={cn(
					"mb-1.5 w-fit select-none font-medium text-foreground text-sm leading-none",
					hideLabel && "sr-only",
				)}
			>
				{label}
			</label>
			<input
				autoCorrect="off"
				spellCheck={false}
				{...props}
				ref={(node) => {
					input.current = node;
					form.register(field, node);
					if (typeof ref === "function") return ref(node);
					if (ref) ref.current = node;
				}}
				id={id}
				type="text"
				dir={field === "name" ? "auto" : "ltr"}
				disabled={disabled || form.disabled}
				value={display(field, form.card[field])}
				aria-required
				aria-invalid={error ? true : undefined}
				aria-describedby={
					[describedBy, error && messageId].filter(Boolean).join(" ") ||
					undefined
				}
				onChange={(event) => form.onEdit(event, field)}
				onKeyDown={handleKeyDown}
				onFocus={(event) => {
					onFocus?.(event);
					form.onFieldFocus(field);
				}}
				onBlur={(event) => {
					onBlur?.(event);
					form.onFieldBlur(event, field);
				}}
				onInvalid={(event) => {
					onInvalid?.(event);
					form.onFieldInvalid(event, field);
				}}
				className={cn(
					"h-9 w-full min-w-0 rounded-md border border-input bg-transparent px-2.5 text-base text-foreground shadow-xs outline-none transition-[color,border-color,box-shadow] placeholder:text-muted-foreground focus-visible:border-ring focus-visible:ring-3 focus-visible:ring-ring/50 disabled:cursor-not-allowed disabled:opacity-50 aria-invalid:border-destructive aria-invalid:focus-visible:ring-destructive/25 md:text-sm dark:bg-input/30",
					field !== "name" && "tabular-nums rtl:text-right",
					inputClassName,
				)}
			/>
			{/* Always takes up its line, so a message never moves the button you are pressing. */}
			<p
				id={messageId}
				data-slot="card-flip-message"
				className="min-h-5 pt-1 text-destructive text-xs leading-4"
			>
				{error}
			</p>
		</div>
	);
}

export function CardFlipNumber(props: CardFlipFieldProps) {
	return (
		<CardFlipField
			label="Card number"
			placeholder="1234 1234 1234 1234"
			autoComplete="cc-number"
			inputMode="numeric"
			{...props}
			field="number"
			part="CardFlipNumber"
		/>
	);
}

export function CardFlipName(props: CardFlipFieldProps) {
	return (
		<CardFlipField
			label="Name on card"
			placeholder="Full name"
			autoComplete="cc-name"
			autoCapitalize="words"
			{...props}
			field="name"
			part="CardFlipName"
		/>
	);
}

export function CardFlipExpiry(props: CardFlipFieldProps) {
	return (
		<CardFlipField
			label="Expiry date"
			placeholder="MM/YY"
			autoComplete="cc-exp"
			inputMode="numeric"
			{...props}
			field="expiry"
			part="CardFlipExpiry"
		/>
	);
}

export function CardFlipCvv(props: CardFlipFieldProps) {
	const { brand } = useCardFormContext("CardFlipCvv");
	return (
		<CardFlipField
			label="Security code"
			placeholder={BRANDS[brand].code === 4 ? "4 digits" : "3 digits"}
			autoComplete="cc-csc"
			inputMode="numeric"
			{...props}
			field="cvv"
			part="CardFlipCvv"
		/>
	);
}

function DefaultLayout({ issuer }: { issuer?: ReactNode }) {
	return (
		<>
			<CardFlipCard issuer={issuer} className="mb-6" />
			<CardFlipNumber />
			<CardFlipName />
			<div className="grid grid-cols-2 gap-3">
				<CardFlipExpiry />
				<CardFlipCvv />
			</div>
		</>
	);
}

function Announcer({ children }: { children: string }) {
	return (
		<span aria-live="polite" className="sr-only">
			{children}
		</span>
	);
}

export interface CardFlipFieldsProps
	extends Omit<ComponentProps<"div">, "defaultValue" | "onChange">,
		CardFormOptions {
	/** Bank name or logo on the card, in the default layout. */
	issuer?: ReactNode;
}

/** The card and its fields without a form of their own, for a checkout you already have. */
export function CardFlipFields({
	value,
	defaultValue,
	onValueChange,
	getMessage,
	autoAdvance,
	disabled,
	issuer,
	className,
	children,
	...props
}: CardFlipFieldsProps) {
	const state = useCardForm({
		value,
		defaultValue,
		onValueChange,
		getMessage,
		autoAdvance,
		disabled,
	});

	return (
		<CardFormContext value={state}>
			<div
				role="group"
				aria-label="Card details"
				{...props}
				data-slot="card-flip-fields"
				className={cn("flex w-full min-w-0 flex-col gap-1", className)}
			>
				{children ?? <DefaultLayout issuer={issuer} />}
				<Announcer>{state.announcement}</Announcer>
			</div>
		</CardFormContext>
	);
}

export interface CardFlipFormProps
	extends Omit<
			ComponentProps<"form">,
			"defaultValue" | "onChange" | "onSubmit"
		>,
		CardFormOptions {
	/** Called with valid details only. Hand them to your payment provider. */
	onCardSubmit?: (
		card: CardDetails & { brand: CardBrand },
		event: FormEvent<HTMLFormElement>,
	) => void;
	/** Text of the button in the default layout. */
	submitLabel?: ReactNode;
	/** Bank name or logo on the card, in the default layout. */
	issuer?: ReactNode;
}

/**
 * A payment form with a live card. The inputs have no `name`, so a submit that
 * happens before React is ready can't put a card number in the URL.
 */
export function CardFlipForm({
	value,
	defaultValue,
	onValueChange,
	getMessage,
	autoAdvance,
	disabled,
	onCardSubmit,
	submitLabel = "Pay",
	issuer,
	className,
	children,
	...props
}: CardFlipFormProps) {
	const state = useCardForm({
		value,
		defaultValue,
		onValueChange,
		getMessage,
		autoAdvance,
		disabled,
	});

	return (
		<CardFormContext value={state}>
			<form
				{...props}
				data-slot="card-flip-form"
				onSubmit={(event) => {
					event.preventDefault();
					onCardSubmit?.({ ...state.card, brand: state.brand }, event);
				}}
				className={cn("flex w-full min-w-0 flex-col gap-1", className)}
			>
				{children ?? (
					<>
						<DefaultLayout issuer={issuer} />
						<button
							type="submit"
							disabled={disabled}
							className="mt-1 h-10 w-full cursor-pointer rounded-md bg-primary px-4 font-medium text-primary-foreground text-sm outline-none transition-[background-color,transform] duration-150 hover:bg-primary/90 focus-visible:ring-3 focus-visible:ring-ring/50 active:scale-[0.98] disabled:pointer-events-none disabled:opacity-50"
						>
							{submitLabel}
						</button>
					</>
				)}
				<Announcer>{state.announcement}</Announcer>
			</form>
		</CardFormContext>
	);
}

export default CardFlipForm;
