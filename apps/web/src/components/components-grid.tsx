"use client";

import { Button } from "@tentui.com/ui/components/button";
import {
	DropdownMenu,
	DropdownMenuContent,
	DropdownMenuGroup,
	DropdownMenuLabel,
	DropdownMenuRadioGroup,
	DropdownMenuRadioItem,
	DropdownMenuTrigger,
} from "@tentui.com/ui/components/dropdown-menu";
import { Spinner } from "@tentui.com/ui/components/spinner";
import {
	ArrowDownAZIcon,
	ChevronDownIcon,
	ClockIcon,
	FlameIcon,
} from "lucide-react";
import { MotionConfig } from "motion/react";
import { useEffect, useLayoutEffect, useMemo, useState } from "react";

import {
	type FeedSponsorPlacement,
	getDefaultFeedSponsorPlacements,
	getRandomFeedSponsorPlacements,
	getShownSponsors,
} from "@/config/sponsor";
import { TOOLBAR_HIT_AREA } from "@/lib/toolbar-button";
import { cn } from "@/lib/utils";
import { components } from "@/registry/components/_registry";

import { ComponentCard } from "./component-card";
import { SponsorCard } from "./sponsor-card";

const SORT_OPTIONS = [
	{
		value: "latest",
		label: "Latest",
		description: "Newest components first",
		icon: ClockIcon,
	},
	{
		value: "popular",
		label: "Popular",
		description: "Most viewed docs pages",
		icon: FlameIcon,
	},
	{
		value: "alphabetical",
		label: "Alphabetical",
		description: "A to Z by name",
		icon: ArrowDownAZIcon,
	},
] as const;

type SortOption = (typeof SORT_OPTIONS)[number]["value"];
type ViewCounts = Record<string, number>;

const DEFAULT_SORT: SortOption = "latest";

function parseSort(value: string | null): SortOption {
	return (
		SORT_OPTIONS.find((option) => option.value === value)?.value ?? DEFAULT_SORT
	);
}

function getTitle(component: (typeof components)[number]) {
	return component.title ?? component.name;
}

function getCreatedAt(component: (typeof components)[number]) {
	const createdAt = component.meta?.createdAt;
	return typeof createdAt === "string" ? createdAt : "";
}

function sortComponents(
	items: typeof components,
	sort: SortOption,
	views: ViewCounts | null,
) {
	// Array#sort is stable, so ties keep registry order (newest first).
	const sorted = [...items];
	if (sort === "alphabetical") {
		sorted.sort((a, b) =>
			getTitle(a).localeCompare(getTitle(b), "en", { sensitivity: "base" }),
		);
	} else if (sort === "popular" && views) {
		sorted.sort((a, b) => (views[b.name] ?? 0) - (views[a.name] ?? 0));
	} else {
		sorted.sort((a, b) => getCreatedAt(b).localeCompare(getCreatedAt(a)));
	}
	return sorted;
}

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

// The sort order lives in `?sort=` so it survives reloads, shared links, and
// back navigation from a component page. The default ("latest") keeps a clean
// URL. The page is prerendered, so the static HTML uses the default order and
// the URL value takes over on the client. The URL is read in a layout effect
// instead of `useSearchParams`, which would need a Suspense boundary and make
// the prerendered HTML ship the whole grid twice (fallback + streamed copy),
// including a duplicate <h1>.
export function ComponentsGrid() {
	const [sort, setSortState] = useState<SortOption>(DEFAULT_SORT);

	useIsomorphicLayoutEffect(() => {
		setSortState(
			parseSort(new URLSearchParams(window.location.search).get("sort")),
		);
	}, []);

	const setSort = (next: SortOption) => {
		setSortState(next);
		const params = new URLSearchParams(window.location.search);
		if (next === DEFAULT_SORT) {
			params.delete("sort");
		} else {
			params.set("sort", next);
		}
		const query = params.toString();
		window.history.replaceState(
			window.history.state,
			"",
			`${window.location.pathname}${query ? `?${query}` : ""}${window.location.hash}`,
		);
	};

	return <ComponentsGridView sort={sort} onSortChange={setSort} />;
}

// Sponsor cards are distributed across the early rows and randomized on the
// client after hydration so SSR HTML matches cleanly while each visit varies.
function ComponentsGridView({
	sort,
	onSortChange,
}: {
	sort: SortOption;
	onSortChange?: (sort: SortOption) => void;
}) {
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

	const [views, setViews] = useState<ViewCounts | null>(null);

	// Fetch view counts only once someone asks for the popular order.
	useEffect(() => {
		if (sort !== "popular" || views) return;
		const controller = new AbortController();
		fetch("/api/views", { signal: controller.signal })
			.then((response) => {
				if (!response.ok) throw new Error("View counts request failed");
				return response.json() as Promise<{ counts?: unknown }>;
			})
			.then(({ counts }) => {
				setViews(
					counts && typeof counts === "object" ? (counts as ViewCounts) : {},
				);
			})
			.catch((error: unknown) => {
				if (!controller.signal.aborted) setViews({});
				if (!(error instanceof DOMException)) console.error(error);
			});
		return () => controller.abort();
	}, [sort, views]);

	const sortedComponents = useMemo(
		() => sortComponents(components, sort, views),
		[sort, views],
	);
	const feedItems = buildFeedItems(sortedComponents, placements);
	const activeSort =
		SORT_OPTIONS.find((option) => option.value === sort) ?? SORT_OPTIONS[0];
	const isLoadingViews = sort === "popular" && !views;

	return (
		<MotionConfig reducedMotion="user">
			<div className="mb-4 flex min-h-8 items-center justify-between gap-4 max-lg:pl-10">
				<h1 className="flex items-baseline gap-1.5 font-normal text-sm">
					<span className="font-medium text-foreground tabular-nums">
						{components.length}
					</span>{" "}
					{/* Visible label stays short so it fits one line on mobile; the
					    sr-only parts keep the full "React components for shadcn/ui"
					    phrase in the h1 for screen readers and search engines. */}
					<span className="text-muted-foreground">
						<span className="sr-only">React </span>
						components
						<span className="sr-only"> for shadcn/ui</span>
					</span>
				</h1>
				<DropdownMenu>
					<DropdownMenuTrigger
						render={
							<Button
								variant="outline"
								size="sm"
								className={cn(
									"group/sort touch-manipulation gap-1.5 pr-2 pl-2.5 font-normal shadow-xs active:scale-[0.97] motion-reduce:active:scale-100",
									TOOLBAR_HIT_AREA,
								)}
								aria-label={`Sort components by ${activeSort.label}`}
								aria-busy={isLoadingViews || undefined}
							>
								<span className="text-muted-foreground">Sort by</span>
								<span className="font-medium text-foreground">
									{activeSort.label}
								</span>
								{isLoadingViews ? (
									<Spinner className="size-3.5 text-muted-foreground" />
								) : (
									<ChevronDownIcon className="size-3.5 text-muted-foreground transition-transform duration-200 ease-out group-data-[popup-open]/sort:rotate-180 motion-reduce:transition-none" />
								)}
							</Button>
						}
					/>
					<DropdownMenuContent align="end" sideOffset={6} className="w-60 p-1">
						<DropdownMenuGroup>
							<DropdownMenuLabel>Sort components</DropdownMenuLabel>
							<DropdownMenuRadioGroup
								value={sort}
								onValueChange={(value) =>
									onSortChange?.(parseSort(value as string))
								}
							>
								{SORT_OPTIONS.map((option) => (
									<DropdownMenuRadioItem
										key={option.value}
										value={option.value}
										closeOnClick
										className="items-start gap-2.5 py-2"
									>
										<span className="mt-0.5 flex size-6 shrink-0 items-center justify-center rounded-md border bg-muted/60 text-muted-foreground">
											<option.icon className="size-3.5" aria-hidden />
										</span>
										<span className="flex flex-col gap-0.5">
											<span className="font-medium leading-none">
												{option.label}
											</span>
											<span className="text-muted-foreground text-xs">
												{option.description}
											</span>
										</span>
									</DropdownMenuRadioItem>
								))}
							</DropdownMenuRadioGroup>
						</DropdownMenuGroup>
					</DropdownMenuContent>
				</DropdownMenu>
			</div>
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
