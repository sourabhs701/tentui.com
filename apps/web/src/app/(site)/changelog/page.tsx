import { Badge } from "@tentui.com/ui/components/badge";
import {
	ArrowUpRightIcon,
	BlocksIcon,
	BookOpenIcon,
	BoxIcon,
	GitCommitHorizontalIcon,
	WrenchIcon,
} from "lucide-react";
import type { Metadata, Route } from "next";
import {
	ARCHIVE_SIDEBAR_ROW,
	ArchiveSidebar,
	ArchiveSidebarActiveRail,
} from "@/components/archive-sidebar";
import { IntentLink as Link } from "@/components/intent-link";
import Section from "@/components/section";
import { blockCategories } from "@/config/registry";
import { SOURCE_CODE_GITHUB_URL } from "@/config/site";
import { getBlogPosts, getComponentDocs } from "@/lib/documents";
import { breadcrumbJsonLd, JsonLdScript } from "@/lib/json-ld";
import { cn } from "@/lib/utils";
import { blocks } from "@/registry/blocks/_registry";

const DESCRIPTION =
	"Every TentUI release: new shadcn/ui components, blocks, engineering guides, and fixes, with dates and links to each live demo and install command.";

const SERIF =
	"'Iowan Old Style', 'Palatino Linotype', Georgia, Cambria, 'Times New Roman', serif";

type Change = {
	type: "component" | "block" | "blog" | "improvement" | "fix";
	title: string;
	description: string;
	href?: string;
};

type Release = {
	id: string;
	date: string;
	displayDate: string;
	title: string;
	summary: string;
	commit?: string;
	changes: Change[];
};

const LAST_CURATED_DATE = "2026-07-26";

const curatedReleases: Release[] = [
	{
		id: "2026.07.26",
		date: "2026-07-26",
		displayDate: "Jul 26, 2026",
		title: "A clearer way through the library",
		summary:
			"This release makes large component collections easier to explore and gives product footers a more complete starting point.",
		commit: "721c6d1",
		changes: [
			{
				type: "component",
				title: "Component Sidebar",
				description:
					"A proximity-reactive navigation rail for dense documentation and component libraries.",
				href: "/components/component-sidebar",
			},
			{
				type: "block",
				title: "Footer 03",
				description:
					"A polished, responsive footer with structured navigation and a stronger brand moment.",
			},
			{
				type: "improvement",
				title: "A simpler block catalog",
				description:
					"Reworked block organization so categories and previews are easier to scan.",
				href: "/blocks",
			},
		],
	},
	{
		id: "2026.07.24",
		date: "2026-07-24",
		displayDate: "Jul 24, 2026",
		title: "More complete landing pages",
		summary:
			"Three new sections cover the moments where a landing page has to explain, reassure, and convert.",
		commit: "4bd2b78",
		changes: [
			{
				type: "block",
				title: "Agency Pricing",
				description:
					"A confident pricing section for service businesses with clear package comparison.",
			},
			{
				type: "block",
				title: "Conversational FAQ",
				description:
					"An approachable FAQ treatment designed to make dense answers feel lighter.",
			},
			{
				type: "block",
				title: "SaaS Hero",
				description:
					"A product-led opening section with a clear hierarchy and focused call to action.",
				href: "/blocks",
			},
		],
	},
	{
		id: "2026.07.21",
		date: "2026-07-21",
		displayDate: "Jul 21, 2026",
		title: "Interaction essentials",
		summary:
			"A set of expressive components for navigation, brand sharing, social proof, and polished interaction.",
		commit: "49654ee",
		changes: [
			{
				type: "component",
				title: "Animated Tabs",
				description:
					"Segmented navigation with a fluid shared-layout indicator and considered defaults.",
				href: "/components/animated-tabs",
			},
			{
				type: "component",
				title: "Brand Context Menu",
				description:
					"A copy-ready menu for sharing logos, colors, and downloadable brand assets.",
				href: "/components/brand-context-menu",
			},
			{
				type: "fix",
				title: "FAQ accordion icon visibility",
				description:
					"Improved icon contrast so expanded and collapsed states remain legible in every theme.",
			},
		],
	},
	{
		id: "2026.07.20",
		date: "2026-07-20",
		displayDate: "Jul 20, 2026",
		title: "Buttons with something to say",
		summary:
			"The first collection focused on physical feedback, clear state changes, and personality in small interactions.",
		commit: "a3b3fe7",
		changes: [
			{
				type: "component",
				title: "3D Buttons",
				description:
					"A tactile action with real depth and immediate press feedback.",
				href: "/components/tailwindcss-buttons",
			},
			{
				type: "component",
				title: "Stateful Button",
				description:
					"Loading, success, and error feedback contained within a single stable action.",
				href: "/components/stateful-button",
			},
			{
				type: "component",
				title: "Scribbled Text",
				description:
					"Colorful, hand-drawn annotations for adding emphasis without losing warmth.",
				href: "/components/scribbled-text",
			},
			{
				type: "component",
				title: "Copy Button",
				description:
					"Clipboard actions with a compact, visible confirmation state.",
				href: "/components/copy-button",
			},
		],
	},
	{
		id: "2026.07.19",
		date: "2026-07-19",
		displayDate: "Jul 19, 2026",
		title: "The collection begins",
		summary:
			"TentUI opened with components that set the standard: useful first, expressive where it earns its place.",
		commit: "787fc97",
		changes: [
			{
				type: "component",
				title: "Animated Arrow",
				description:
					"A small directional cue that moves when its parent interaction becomes active.",
				href: "/components/animated-arrow",
			},
			{
				type: "improvement",
				title: "Registry previews",
				description:
					"Faster, clearer previews for evaluating a component before bringing it into a project.",
				href: "/components",
			},
		],
	},
];

const monthFormatter = new Intl.DateTimeFormat("en-US", {
	month: "long",
	year: "numeric",
	timeZone: "UTC",
});

const dayFormatter = new Intl.DateTimeFormat("en-US", {
	month: "short",
	day: "2-digit",
	year: "numeric",
	timeZone: "UTC",
});

const changeTypeOrder: Record<Change["type"], number> = {
	component: 0,
	block: 1,
	blog: 2,
	improvement: 3,
	fix: 4,
};

function formatCount(count: number, singular: string, plural: string) {
	return `${count} ${count === 1 ? singular : plural}`;
}

function summarizeMonthChanges(changes: Change[], monthLabel: string) {
	const componentsCount = changes.filter((c) => c.type === "component").length;
	const blocksCount = changes.filter((c) => c.type === "block").length;
	const guidesCount = changes.filter((c) => c.type === "blog").length;

	const parts: string[] = [];
	if (componentsCount > 0) {
		parts.push(formatCount(componentsCount, "new component", "new components"));
	}
	if (blocksCount > 0) {
		parts.push(formatCount(blocksCount, "new block", "new blocks"));
	}
	if (guidesCount > 0) {
		parts.push(
			formatCount(guidesCount, "engineering guide", "engineering guides"),
		);
	}

	if (parts.length === 0) {
		return `Updates shipped in ${monthLabel}.`;
	}

	const list =
		parts.length === 1
			? parts[0]
			: parts.length === 2
				? `${parts[0]} and ${parts[1]}`
				: `${parts.slice(0, -1).join(", ")}, and ${parts[parts.length - 1]}`;

	return `${list} shipped in ${monthLabel}.`;
}

function buildDynamicReleases(): Release[] {
	type DatedChange = Change & { createdAt: string };
	const items: DatedChange[] = [];

	for (const doc of getComponentDocs()) {
		const createdAt = toIsoDate(doc.metadata.createdAt);
		if (!createdAt || createdAt <= LAST_CURATED_DATE) continue;
		items.push({
			type: "component",
			title: doc.metadata.title,
			description: doc.metadata.description,
			href: `/components/${doc.slug}`,
			createdAt,
		});
	}

	for (const block of blocks) {
		const createdAt =
			typeof block.meta?.createdAt === "string"
				? block.meta.createdAt
				: undefined;
		if (!createdAt || createdAt <= LAST_CURATED_DATE) continue;
		const category = block.categories?.find((categoryName) =>
			blockCategories.some((candidate) => candidate.name === categoryName),
		);
		items.push({
			type: "block",
			title: block.title ?? block.name,
			description:
				block.description ?? `Added the ${block.title ?? block.name} block.`,
			href: category ? `/blocks/${category}#${block.name}` : "/blocks",
			createdAt,
		});
	}

	for (const post of getBlogPosts()) {
		const createdAt = toIsoDate(post.metadata.createdAt);
		if (!createdAt || createdAt <= LAST_CURATED_DATE) continue;
		items.push({
			type: "blog",
			title: post.metadata.title,
			description: post.metadata.description,
			href: `/blog/${post.slug}`,
			createdAt,
		});
	}

	const grouped = new Map<string, DatedChange[]>();
	for (const item of items) {
		const monthKey = item.createdAt.slice(0, 7);
		const bucket = grouped.get(monthKey);
		if (bucket) bucket.push(item);
		else grouped.set(monthKey, [item]);
	}

	return [...grouped.entries()]
		.sort(([a], [b]) => b.localeCompare(a))
		.map(([monthKey, bucket]) => {
			const sortedBucket = [...bucket].sort(
				(a, b) =>
					b.createdAt.localeCompare(a.createdAt) ||
					changeTypeOrder[a.type] - changeTypeOrder[b.type] ||
					a.title.localeCompare(b.title),
			);
			const latestDate = sortedBucket[0]!.createdAt;
			const monthLabel = monthFormatter.format(new Date(`${monthKey}-01`));
			const title =
				monthKey === LAST_CURATED_DATE.slice(0, 7)
					? `Late ${monthLabel} releases`
					: `${monthLabel} releases`;
			const changes: Change[] = sortedBucket.map(
				({ createdAt: _createdAt, ...change }) => change,
			);

			return {
				id: latestDate.replaceAll("-", "."),
				date: latestDate,
				displayDate: dayFormatter.format(new Date(latestDate)),
				title,
				summary: summarizeMonthChanges(changes, monthLabel),
				changes,
			};
		});
}

const changeLabels: Record<Change["type"], string> = {
	component: "Component",
	block: "Block",
	blog: "Guide",
	improvement: "Improved",
	fix: "Fixed",
};

const changeIcons = {
	component: BoxIcon,
	block: BlocksIcon,
	blog: BookOpenIcon,
	improvement: WrenchIcon,
	fix: WrenchIcon,
};

export const dynamic = "force-static";
export const revalidate = false;

const OG_TITLE = "TentUI Changelog";
const OG_IMAGE = `/og/simple?title=${encodeURIComponent(OG_TITLE)}&description=${encodeURIComponent(DESCRIPTION)}`;

export const metadata: Metadata = {
	title: "Changelog: New shadcn/ui Components and Blocks",
	description: DESCRIPTION,
	alternates: { canonical: "/changelog" },
	openGraph: {
		title: OG_TITLE,
		description: DESCRIPTION,
		url: "/changelog",
		type: "website",
		images: [{ url: OG_IMAGE, width: 1200, height: 630, alt: OG_TITLE }],
	},
	twitter: {
		card: "summary_large_image",
		title: OG_TITLE,
		description: DESCRIPTION,
		images: [OG_IMAGE],
	},
};

export default function ChangelogPage() {
	const releases = [...buildDynamicReleases(), ...curatedReleases];

	return (
		<div className="overflow-x-clip bg-background text-foreground">
			<JsonLdScript
				data={breadcrumbJsonLd([
					{ name: "Home", href: "/" },
					{ name: "Changelog", href: "/changelog" },
				])}
			/>
			<Section>
				<header className="px-4 py-16 md:py-20">
					<div className="flex flex-col items-start justify-between gap-8 md:flex-row md:items-end">
						<div>
							<h1
								className="max-w-2xl font-normal text-4xl leading-[1.08] tracking-[-0.02em] md:text-5xl"
								style={{ fontFamily: SERIF }}
							>
								Changelog
							</h1>
							<p className="mt-5 max-w-xl text-[15px] text-muted-foreground leading-relaxed">
								{DESCRIPTION}
							</p>
						</div>

						<Link
							href={`${SOURCE_CODE_GITHUB_URL}/commits/main`}
							target="_blank"
							rel="noreferrer"
							className="inline-flex h-9 items-center gap-2 rounded-md border border-border bg-background px-3 font-medium text-sm shadow-xs transition-[background-color,transform] duration-150 ease-[cubic-bezier(0.23,1,0.32,1)] hover:bg-muted active:scale-[0.97]"
						>
							<GitCommitHorizontalIcon aria-hidden="true" className="size-4" />
							All commits
							<ArrowUpRightIcon aria-hidden="true" className="size-4" />
						</Link>
					</div>
				</header>

				<div className="screen-line-top grid grid-cols-1 md:grid-cols-[232px_minmax(0,1fr)]">
					<ArchiveSidebar title="Releases" aria-label="Changelog releases">
						{releases.map((release, index) => (
							<li key={release.id}>
								<a
									href={`#release-${release.id}`}
									className={cn(
										ARCHIVE_SIDEBAR_ROW,
										index === 0
											? "bg-primary/10 text-foreground"
											: "text-muted-foreground hover:bg-muted hover:text-foreground",
									)}
								>
									{index === 0 ? <ArchiveSidebarActiveRail /> : null}
									<span className="tabular-nums">{release.id}</span>
									{index === 0 ? (
										<span className="ml-auto text-[10px] text-primary uppercase tracking-wide">
											Latest
										</span>
									) : null}
								</a>
							</li>
						))}
					</ArchiveSidebar>

					<section aria-label="Release notes" className="min-w-0">
						{releases.map((release, index) => (
							<ReleaseEntry
								key={release.id}
								release={release}
								latest={index === 0}
							/>
						))}
					</section>
				</div>
			</Section>
		</div>
	);
}

function ReleaseEntry({
	release,
	latest,
}: {
	release: Release;
	latest: boolean;
}) {
	return (
		<article
			id={`release-${release.id}`}
			className="scroll-mt-20 border-border border-b border-dashed px-5 py-12 sm:px-8 md:px-12 md:py-16"
		>
			<div className="flex flex-wrap items-center gap-3">
				<span className="font-mono text-[11px] text-muted-foreground tabular-nums">
					{release.id}
				</span>
				{latest ? <Badge variant="default">Latest</Badge> : null}
			</div>

			<h2
				className="mt-5 max-w-2xl font-normal text-2xl leading-tight tracking-[-0.015em] sm:text-3xl"
				style={{ fontFamily: SERIF }}
			>
				{release.title}
			</h2>
			<p className="mt-4 max-w-2xl text-[15px] text-muted-foreground leading-relaxed">
				{release.summary}
			</p>

			<ul className="mt-9 flex flex-col border-border border-t">
				{release.changes.map((change) => (
					<li
						key={`${change.type}-${change.href ?? change.title}`}
						className="group grid grid-cols-[auto_minmax(0,1fr)] gap-x-4 border-border border-b py-5 sm:grid-cols-[108px_minmax(0,1fr)_auto] sm:items-start"
					>
						<ChangeType type={change.type} />
						<div className="min-w-0">
							<h3 className="font-medium text-[14px] leading-5">
								{change.href ? (
									<Link
										href={change.href as Route}
										className="underline decoration-border underline-offset-4 transition-colors hover:text-primary hover:decoration-primary"
									>
										{change.title}
									</Link>
								) : (
									change.title
								)}
							</h3>
							<p className="mt-1 max-w-xl text-[13px] text-muted-foreground leading-relaxed">
								{change.description}
							</p>
						</div>
						{change.href ? (
							<ArrowUpRightIcon
								aria-hidden="true"
								className="mt-0.5 hidden size-3.5 text-muted-foreground transition-[color,transform] duration-150 ease-[cubic-bezier(0.23,1,0.32,1)] group-hover:translate-x-0.5 group-hover:-translate-y-0.5 group-hover:text-primary sm:block"
							/>
						) : null}
					</li>
				))}
			</ul>

			{release.commit ? (
				<Link
					href={`${SOURCE_CODE_GITHUB_URL}/commit/${release.commit}`}
					target="_blank"
					rel="noreferrer"
					className="mt-6 inline-flex items-center gap-2 font-mono text-[11px] text-muted-foreground transition-colors hover:text-foreground"
				>
					<GitCommitHorizontalIcon aria-hidden="true" className="size-3.5" />
					View commit {release.commit}
					<ArrowUpRightIcon aria-hidden="true" className="size-3" />
				</Link>
			) : null}
		</article>
	);
}

function ChangeType({ type }: { type: Change["type"] }) {
	const Icon = changeIcons[type];

	return (
		<div className="flex h-5 items-center gap-1.5 font-mono text-[10px] text-muted-foreground uppercase tracking-[0.08em]">
			<Icon aria-hidden="true" className="size-3" />
			<span className="max-sm:sr-only">{changeLabels[type]}</span>
		</div>
	);
}

// Unquoted YAML dates in frontmatter parse as Date objects, quoted ones as
// strings. Normalize both to YYYY-MM-DD.
function toIsoDate(value: unknown): string | undefined {
	if (value instanceof Date) {
		return Number.isNaN(value.getTime())
			? undefined
			: value.toISOString().slice(0, 10);
	}
	return typeof value === "string" && value ? value : undefined;
}
