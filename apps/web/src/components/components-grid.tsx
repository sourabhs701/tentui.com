"use client";

import { MotionConfig } from "motion/react";
import { useEffect, useLayoutEffect, useState } from "react";

import {
	type FeedSponsorPlacement,
	getDefaultFeedSponsorPlacements,
	getRandomFeedSponsorPlacements,
	getShownSponsors,
} from "@/config/sponsor";
import { components } from "@/registry/components/_registry";

import { ComponentCard } from "./component-card";
import { SponsorCard } from "./sponsor-card";

const LAST_POSITIONS_KEY = "tentui:feed-sponsor-positions";

const useIsomorphicLayoutEffect =
	typeof window !== "undefined" ? useLayoutEffect : useEffect;

type FeedItem =
	| { kind: "component"; component: (typeof components)[number]; index: number }
	| { kind: "sponsor"; slot: number; index: number };

function readPreviousPositions(): number[] | undefined {
	try {
		const raw = window.sessionStorage.getItem(LAST_POSITIONS_KEY);
		if (!raw) return undefined;
		const parsed: unknown = JSON.parse(raw);
		if (
			Array.isArray(parsed) &&
			parsed.every(
				(value) => typeof value === "number" && Number.isInteger(value),
			)
		) {
			return parsed;
		}
	} catch {
		// Ignore storage restrictions (e.g. private mode or sandboxed iframes).
	}
	return undefined;
}

function writePreviousPositions(positions: number[]) {
	try {
		window.sessionStorage.setItem(
			LAST_POSITIONS_KEY,
			JSON.stringify(positions),
		);
	} catch {
		// Ignore storage restrictions.
	}
}

function buildFeedItems(
	items: typeof components,
	placements: readonly FeedSponsorPlacement[],
): FeedItem[] {
	const sponsorByPosition = new Map<number, number>();
	for (const placement of placements) {
		sponsorByPosition.set(placement.position, placement.slot);
	}

	const total = items.length + placements.length;
	const result: FeedItem[] = [];
	let componentCursor = 0;

	for (let index = 0; index < total; index++) {
		const slot = sponsorByPosition.get(index);
		if (slot !== undefined) {
			result.push({ kind: "sponsor", slot, index });
		} else if (componentCursor < items.length) {
			result.push({
				kind: "component",
				component: items[componentCursor++],
				index,
			});
		}
	}

	while (componentCursor < items.length) {
		result.push({
			kind: "component",
			component: items[componentCursor++],
			index: result.length,
		});
	}

	return result;
}

// Sponsor cards are distributed across the early rows and randomized on the
// client after hydration so SSR HTML matches cleanly while each visit varies.
export function ComponentsGrid() {
	const shownFeed = getShownSponsors().feed;
	const [placements, setPlacements] = useState<FeedSponsorPlacement[]>(() =>
		getDefaultFeedSponsorPlacements(components.length, shownFeed.length),
	);

	useIsomorphicLayoutEffect(() => {
		const previousPositions = readPreviousPositions();
		const next = getRandomFeedSponsorPlacements(components.length, shownFeed, {
			previousPositions,
		});
		writePreviousPositions(next.map((placement) => placement.position));
		setPlacements(next);
	}, []);

	const feedItems = buildFeedItems(components, placements);

	return (
		<MotionConfig reducedMotion="user">
			<div className="mb-10 grid grid-cols-1 gap-2 sm:grid-cols-2 lg:grid-cols-3">
				{feedItems.map((item) =>
					item.kind === "sponsor" ? (
						<SponsorCard
							key={`sponsor-${item.slot}`}
							slot={item.slot}
							index={item.index}
						/>
					) : (
						<ComponentCard
							key={item.component.name}
							component={item.component}
							index={item.index}
						/>
					),
				)}
			</div>
		</MotionConfig>
	);
}
