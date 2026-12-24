import { X_PROFILE_URL } from "@/config/site";

export const SPONSOR_EMAIL = "sourabh@srb.codes";

/** X profile for sponsorship DMs. */
export const SPONSOR_X_URL = X_PROFILE_URL;
export const SPONSOR_X_HANDLE = "@srbcode";

const SPONSOR_REF = "tentui.com";

export type HeaderSponsor = {
	name: string;
	/** Destination for the header logo. `ref=tentui.com` is added. */
	href: string;
	logoSrc: string;
	logoDarkSrc?: string;
	/** Our own product, not a paid placement: linked without `rel="sponsored"`. */
	house?: boolean;
	/** Show this house ad in the top bar itself, not only in the sponsor lists. */
	inTopBar?: boolean;
};

/** Booked top-bar sponsors (up to `SPONSOR_PLACEMENTS.header.slots`). */
export const HEADER_SPONSORS: HeaderSponsor[] = [];

/** House ads (our own products) filling top-bar slots that are still open, in order. */
export const HEADER_HOUSE_SPONSORS: HeaderSponsor[] = [
	{
		name: "Penwobble",
		href: "https://penwobble.com",
		logoSrc: "/images/sponsors/penwobble-mark.svg",
		logoDarkSrc: "/images/sponsors/penwobble-mark-dark.svg",
		house: true,
		inTopBar: true,
	},
	{
		name: "tools.srb.codes",
		href: "https://tools.srb.codes",
		logoSrc: "/images/sponsors/iloveimg-mark.svg",
		logoDarkSrc: "/images/sponsors/iloveimg-mark-dark.svg",
		house: true,
	},
	{
		name: "tkit.ai",
		href: "https://tkit.ai",
		logoSrc: "/images/sponsors/tkit-mark.svg",
		logoDarkSrc: "/images/sponsors/tkit-mark-dark.svg",
		house: true,
	},
];

export type FeedSponsor = {
	name: string;
	/** Destination for the feed card. `ref=tentui.com` is added. */
	href: string;
	/** Square mark shown in the card's bottom-left corner. */
	logoSrc: string;
	logoDarkSrc?: string;
	/** One short line, revealed beside the logo on hover. */
	description: string;
	imageSrc: string;
	imageDarkSrc?: string;
	/** Optional looping clip, played while the card is hovered. */
	videoSrc?: string;
	/** Our own product, not a paid placement: linked without `rel="sponsored"`. */
	house?: boolean;
};

/** Booked feed-card sponsors on /components (up to `SPONSOR_PLACEMENTS.feed.slots`). */
export const FEED_SPONSORS: FeedSponsor[] = [];

/** House ads (our own products) filling feed slots that are still open, in order. */
export const FEED_HOUSE_SPONSORS: FeedSponsor[] = [
	{
		name: "Penwobble",
		href: "https://penwobble.com",
		logoSrc: "/images/sponsors/penwobble-mark.svg",
		logoDarkSrc: "/images/sponsors/penwobble-mark-dark.svg",
		description: "Free hand-drawn icons that move",
		imageSrc: "/images/sponsors/penwobble-card.webp",
		house: true,
	},
	{
		name: "srb.codes",
		href: "https://work.srb.codes",
		logoSrc: "/images/srb-logo.svg",
		logoDarkSrc: "/images/srb-logo-dark.svg",
		description: "A design studio that ships in days",
		imageSrc: "/images/sponsors/srb-work.webp",
		house: true,
	},
];

/**
 * Default grid positions for feed sponsor cards used during SSR and initial
 * hydration before client-side randomization. Spread across all three desktop
 * columns and alternating columns on two-column layouts, never position 0.
 */
export const FEED_SPONSOR_POSITIONS = [1, 6, 11] as const;

export type FeedSponsorPlacement = {
	/** Zero-based index in the combined components + sponsors grid. */
	position: number;
	/** Zero-based index into `getShownSponsors().feed`. */
	slot: number;
};

const DESKTOP_COLUMN_PERMUTATIONS: readonly (readonly [
	number,
	number,
	number,
])[] = [
	[0, 1, 2],
	[0, 2, 1],
	[1, 0, 2],
	[1, 2, 0],
	[2, 0, 1],
	[2, 1, 0],
];

function shuffle<T>(items: readonly T[], random: () => number): T[] {
	const result = [...items];
	for (let i = result.length - 1; i > 0; i--) {
		const j = Math.floor(random() * (i + 1));
		[result[i], result[j]] = [result[j], result[i]];
	}
	return result;
}

function pickOne<T>(items: readonly T[], random: () => number): T {
	return items[Math.floor(random() * items.length)];
}

function positionsEqual(a: readonly number[], b: readonly number[]) {
	return a.length === b.length && a.every((value, index) => value === b[index]);
}

function getThreeSlotColumnGroups(totalItems: number) {
	const maxPos = Math.min(totalItems - 1, 17);
	const groups: number[][][] = [];

	for (const [c0, c1, c2] of DESKTOP_COLUMN_PERMUTATIONS) {
		const valid: number[][] = [];
		// Keep index 0 reserved for a component card; row 0 or row 1 for first sponsor.
		const p0Candidates = c0 === 0 ? [3] : [c0, 3 + c0];
		for (const p0 of p0Candidates) {
			for (let r1 = 1; r1 <= 4; r1++) {
				const p1 = r1 * 3 + c1;
				if (p1 - p0 < 4 || p1 - p0 > 8) continue;
				for (let r2 = r1 + 1; r2 <= 5; r2++) {
					const p2 = r2 * 3 + c2;
					if (p2 > maxPos || p2 - p1 < 4 || p2 - p1 > 8) continue;
					// Avoid placing all three cards in the same column on 2-column grids.
					if (p0 % 2 === p1 % 2 && p1 % 2 === p2 % 2) continue;
					valid.push([p0, p1, p2]);
				}
			}
		}
		if (valid.length > 0) groups.push(valid);
	}

	return groups;
}

function pickGeneralFeedPositions(
	componentCount: number,
	slotCount: number,
	random: () => number,
): number[] {
	const totalItems = componentCount + slotCount;
	const minStart = componentCount > 0 ? 1 : 0;
	const maxPos = Math.min(
		totalItems - 1,
		Math.max(slotCount * 6 - 1, minStart + slotCount - 1),
	);
	const span = maxPos - minStart + 1;
	const positions: number[] = [];
	const usedDesktopCols = new Set<number>();

	for (let i = 0; i < slotCount; i++) {
		const remainingAfter = slotCount - 1 - i;
		const prev = positions[i - 1];
		const minPos = prev === undefined ? minStart : prev + 1;
		const maxAllowed = maxPos - remainingAfter;

		const bandStart = Math.max(
			minPos,
			minStart + Math.floor((i * span) / slotCount),
		);
		const bandEnd = Math.min(
			maxAllowed,
			Math.max(
				bandStart,
				minStart + Math.floor(((i + 1) * span) / slotCount) - 1,
			),
		);

		const candidates: number[] = [];
		for (let pos = bandStart; pos <= bandEnd; pos++) candidates.push(pos);
		if (candidates.length === 0) {
			for (let pos = minPos; pos <= maxAllowed; pos++) candidates.push(pos);
		}

		// Score candidates: prefer spacing >= 3, unused 3-col column, and alternating 2-col column.
		let bestScore = Number.NEGATIVE_INFINITY;
		let best: number[] = [];
		for (const pos of candidates) {
			let score = 0;
			if (prev === undefined || pos - prev >= 3) score += 4;
			else if (pos - prev >= 2) score += 2;
			if (!usedDesktopCols.has(pos % 3)) score += 3;
			else if (prev === undefined || pos % 3 !== prev % 3) score += 1;
			if (prev === undefined || pos % 2 !== prev % 2) score += 1;

			if (score > bestScore) {
				bestScore = score;
				best = [pos];
			} else if (score === bestScore) {
				best.push(pos);
			}
		}

		const chosen = pickOne(best, random);
		positions.push(chosen);
		usedDesktopCols.add(chosen % 3);
	}

	return positions;
}

/**
 * Deterministic placements used for SSR and initial hydration.
 * Guarantees every sponsor slot is placed within `0 .. componentCount + slotCount - 1`.
 */
export function getDefaultFeedSponsorPlacements(
	componentCount: number,
	slotCount = SPONSOR_PLACEMENTS.feed.slots,
): FeedSponsorPlacement[] {
	if (slotCount <= 0) return [];
	const totalItems = Math.max(0, componentCount) + slotCount;
	if (componentCount <= 0) {
		return Array.from({ length: slotCount }, (_, slot) => ({
			position: slot,
			slot,
		}));
	}

	const defaultPositions = FEED_SPONSOR_POSITIONS.slice(0, slotCount);
	if (
		defaultPositions.length === slotCount &&
		defaultPositions.every((position) => position < totalItems)
	) {
		return defaultPositions.map((position, slot) => ({ position, slot }));
	}

	return pickGeneralFeedPositions(componentCount, slotCount, () => 0.5).map(
		(position, slot) => ({ position, slot }),
	);
}

/**
 * Picks randomized, balanced grid positions for feed sponsor cards:
 * - Never occupies position 0 (the first card stays a component).
 * - Spreads three slots across all three desktop columns (left, center, right)
 *   with equal column probability, never stacking two sponsors in the same row
 *   or column on desktop, and balancing left/right columns on 2-column grids.
 * - Keeps booked/house sponsors ahead of open slots while rotating multiple
 *   booked sponsors fairly among the top positions.
 */
export function getRandomFeedSponsorPlacements(
	componentCount: number,
	feedSlots: readonly (FeedSponsor | null)[],
	options?: {
		random?: () => number;
		previousPositions?: readonly number[];
	},
): FeedSponsorPlacement[] {
	const slotCount = feedSlots.length;
	if (slotCount <= 0) return [];

	const random = options?.random ?? Math.random;
	const totalItems = Math.max(0, componentCount) + slotCount;
	if (componentCount <= 0) {
		return Array.from({ length: slotCount }, (_, slot) => ({
			position: slot,
			slot,
		}));
	}

	const previous = options?.previousPositions;
	let positions: number[];

	if (slotCount === 3 && totalItems >= 16) {
		const allGroups = getThreeSlotColumnGroups(totalItems);
		// Prefer moving the lead sponsor to a new position on reload when possible.
		const freshLeadGroups = previous
			? allGroups
					.map((group) =>
						group.filter(
							(candidate) =>
								candidate[0] !== previous[0] &&
								!positionsEqual(candidate, previous),
						),
					)
					.filter((group) => group.length > 0)
			: [];

		const nonRepeatingGroups =
			freshLeadGroups.length > 0
				? freshLeadGroups
				: previous
					? allGroups
							.map((group) =>
								group.filter(
									(candidate) => !positionsEqual(candidate, previous),
								),
							)
							.filter((group) => group.length > 0)
					: allGroups;

		const pool = nonRepeatingGroups.length > 0 ? nonRepeatingGroups : allGroups;
		const chosenGroup = pickOne(pool, random);
		positions = pickOne(chosenGroup, random);
	} else {
		positions = pickGeneralFeedPositions(componentCount, slotCount, random);
	}

	const filledSlots: number[] = [];
	const openSlots: number[] = [];
	for (let slot = 0; slot < slotCount; slot++) {
		if (feedSlots[slot]) filledSlots.push(slot);
		else openSlots.push(slot);
	}

	const orderedSlots = [
		...shuffle(filledSlots, random),
		...shuffle(openSlots, random),
	];

	return positions.map((position, index) => ({
		position,
		slot: orderedSlots[index],
	}));
}

/** Paid placements are `sponsored`; our own products keep the referrer and pass link equity. */
export function sponsorRel(sponsor: { house?: boolean }) {
	return sponsor.house ? "noopener" : "sponsored noopener noreferrer";
}

export function sponsorHref(href: string) {
	const url = new URL(href);
	url.searchParams.set("ref", SPONSOR_REF);
	return url.toString();
}

export type SponsorPlacement = "header" | "feed";

export type SponsorPlacementInfo = {
	label: string;
	/** How many sponsors this placement takes at once. */
	slots: number;
	summary: string;
};

/**
 * Available placements, each with `slots` sponsors at once. The house ads above
 * fill a free spot until the placement is fully booked.
 */
export const SPONSOR_PLACEMENTS: Record<
	SponsorPlacement,
	SponsorPlacementInfo
> = {
	header: {
		label: "Top bar",
		slots: 3,
		summary: "Your logo in the bar at the top of every page.",
	},
	feed: {
		label: "Feed card",
		slots: 3,
		summary: "Your image mixed into the top rows of /components.",
	},
};

export const SPONSOR_PLACEMENT_IDS = Object.keys(
	SPONSOR_PLACEMENTS,
) as SponsorPlacement[];

export function getPlacementAvailability(placement: SponsorPlacement) {
	const total = SPONSOR_PLACEMENTS[placement].slots;
	const booked =
		placement === "header" ? HEADER_SPONSORS.length : FEED_SPONSORS.length;
	const remaining = Math.max(0, total - booked);
	return { total, remaining, available: remaining > 0 };
}

/**
 * What each placement shows: its booked sponsors, then the house ads while a
 * slot is still free. The feed gets one entry per card position; `null` is an
 * open slot.
 */
export function getShownSponsors() {
	const header: HeaderSponsor[] = [...HEADER_SPONSORS];
	for (const house of HEADER_HOUSE_SPONSORS) {
		if (header.length >= SPONSOR_PLACEMENTS.header.slots) break;
		header.push(house);
	}

	const feed: (FeedSponsor | null)[] = [...FEED_SPONSORS];
	for (const house of FEED_HOUSE_SPONSORS) {
		if (feed.length >= SPONSOR_PLACEMENTS.feed.slots) break;
		feed.push(house);
	}
	while (feed.length < SPONSOR_PLACEMENTS.feed.slots) feed.push(null);

	return {
		header: header.slice(0, SPONSOR_PLACEMENTS.header.slots),
		/** Show the dashed "sponsor" button while a top-bar slot is free. */
		headerOpen: HEADER_SPONSORS.length < SPONSOR_PLACEMENTS.header.slots,
		feed: feed.slice(0, SPONSOR_PLACEMENTS.feed.slots),
	};
}

export function sponsorMailto(placement?: SponsorPlacement) {
	if (!placement) {
		const subject = encodeURIComponent("Sponsorship — TentUI");
		return `mailto:${SPONSOR_EMAIL}?subject=${subject}`;
	}

	const info = SPONSOR_PLACEMENTS[placement];
	const subject = encodeURIComponent(`Sponsor TentUI — ${info.label}`);
	const lines = [
		"Hi Sourabh,",
		"",
		`I'd like to book a ${info.label} sponsor slot on TentUI.`,
		"",
		"Product name:",
		"Website URL:",
		...(placement === "feed" ? ["Tagline:"] : []),
		"Preferred start date:",
	];
	const body = encodeURIComponent(lines.join("\n"));
	return `mailto:${SPONSOR_EMAIL}?subject=${subject}&body=${body}`;
}
