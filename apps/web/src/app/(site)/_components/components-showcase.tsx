import type { Route } from "next";
import { ComponentPreviewMedia } from "@/components/component-preview-media";
import { IntentLink as Link } from "@/components/intent-link";
import { components } from "@/lib/components";
import { cn } from "@/lib/utils";
import {
	HOME_CARD,
	HOME_SECTION,
	SectionHeader,
	SectionLink,
} from "./section-header";

// Six fill the grid at every breakpoint: 2 or 3 columns.
const SHOWCASE_COUNT = 6;

type ComponentItem = (typeof components)[number];

function createdAt(item: ComponentItem) {
	const value = item.meta?.createdAt;
	return typeof value === "string" ? value : "";
}

// The newest components that have a recorded preview. The hero carousel
// already shows the long-standing ones, so this never repeats it for long.
const newestComponents = components
	.filter((item) => createdAt(item) && typeof item.meta?.video === "string")
	.sort((a, b) => createdAt(b).localeCompare(createdAt(a)))
	.slice(0, SHOWCASE_COUNT);

// Fixed locale and time zone: the dates are calendar days, not instants.
const dateFormat = new Intl.DateTimeFormat("en", {
	day: "numeric",
	month: "short",
	timeZone: "UTC",
});

function ShowcaseCard({ item }: { item: ComponentItem }) {
	return (
		<Link
			href={`/components/${item.name}` as Route}
			className="group flex flex-col rounded-xl outline-none"
		>
			<div
				className={cn(
					HOME_CARD,
					"relative aspect-4/3 w-full overflow-hidden transition-colors duration-150 group-hover:border-foreground/25 group-focus-visible:border-ring group-focus-visible:ring-2 group-focus-visible:ring-ring/40",
				)}
			>
				<ComponentPreviewMedia
					component={item}
					sizes="(min-width: 1024px) 33vw, 50vw"
				/>
			</div>
			<div className="mt-3 flex items-baseline justify-between gap-3 text-sm">
				<h3 className="min-w-0 truncate font-medium">
					{item.title ?? item.name}
				</h3>
				<time
					className="shrink-0 text-muted-foreground tabular-nums max-sm:hidden"
					dateTime={createdAt(item)}
				>
					{dateFormat.format(new Date(createdAt(item)))}
				</time>
			</div>
		</Link>
	);
}

export function ComponentsShowcase() {
	if (newestComponents.length === 0) return null;

	return (
		<section
			aria-labelledby="landing-showcase-heading"
			className={HOME_SECTION}
		>
			<SectionHeader
				id="landing-showcase-heading"
				title={`${components.length} components`}
				description="The six newest are below. Every page has a live preview, the props, and the one command that installs it."
				action={<SectionLink href="/components">All components</SectionLink>}
			/>

			<ul className="mt-8 grid grid-cols-2 gap-x-3 gap-y-6 sm:gap-x-4 sm:gap-y-8 lg:grid-cols-3">
				{newestComponents.map((item) => (
					<li key={item.name}>
						<ShowcaseCard item={item} />
					</li>
				))}
			</ul>
		</section>
	);
}
