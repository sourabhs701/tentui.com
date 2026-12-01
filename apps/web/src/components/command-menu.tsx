"use client";

import {
	BookOpenIcon,
	BoxIcon,
	FileTextIcon,
	HistoryIcon,
	LayoutPanelTopIcon,
	MonitorIcon,
	MoonStarIcon,
	NewspaperIcon,
	RssIcon,
	SunMediumIcon,
} from "lucide-react";
import type { Route } from "next";
import { useRouter } from "next/navigation";
import { useTheme } from "next-themes";
import { type ReactElement, useCallback } from "react";
import { toast } from "sonner";

import { GITHUB_REPOSITORY } from "@/config/site";
import { useClickSound } from "@/hooks/soundcn/use-click-sound";
import { trackEvent } from "@/lib/events";
import {
	SearchCommand,
	type SearchCommandGroup,
	type SearchCommandItem,
} from "@/registry/components/search-command";
import { copyText } from "@/utils/copy";

import { GitHubIcon } from "./icons";
import { getTentUiMarkSVG, TentUiMark } from "./tentui-mark";

type CommandLink = {
	title: string;
	href: string;
	description?: string;
	category?: string;
	icon?: ReactElement;
	shortcut?: string;
	keywords?: string[];
	openInNewTab?: boolean;
	onAfterSelect?: () => void;
};

type CommandMenuLink = Pick<CommandLink, "title" | "href" | "category"> & {
	description?: string;
};

const MENU_LINKS: CommandLink[] = [
	{
		title: "Home",
		href: "/",
		icon: <TentUiMark className="size-4 text-foreground" />,
		shortcut: "GH",
	},
	{
		title: "Components",
		href: "/components",
		icon: <BoxIcon />,
		shortcut: "GC",
	},
	{
		title: "Blocks",
		href: "/blocks",
		icon: <LayoutPanelTopIcon />,
		shortcut: "GB",
	},
	{
		title: "Docs",
		href: "/docs",
		icon: <BookOpenIcon />,
		shortcut: "GD",
		keywords: ["documentation", "installation", "mcp"],
	},
	{
		title: "Blog",
		href: "/blog",
		icon: <NewspaperIcon />,
		shortcut: "GL",
		keywords: ["guides", "articles", "posts"],
	},
	{
		title: "Changelog",
		href: "/changelog",
		icon: <HistoryIcon />,
		keywords: ["releases", "updates"],
	},
];

const OTHER_LINKS: CommandLink[] = [
	{
		title: "llms.txt",
		href: "/llms.txt",
		icon: <FileTextIcon />,
		openInNewTab: true,
	},
	{
		title: "RSS Feed",
		href: "/rss",
		icon: <RssIcon />,
		openInNewTab: true,
		onAfterSelect: () =>
			trackEvent({
				name: "rss_click",
				properties: { location: "command_menu", feed: "/rss" },
			}),
	},
	{
		title: "Blog RSS Feed",
		href: "/blog/rss",
		icon: <RssIcon />,
		openInNewTab: true,
		onAfterSelect: () =>
			trackEvent({
				name: "rss_click",
				properties: { location: "command_menu", feed: "/blog/rss" },
			}),
	},
];

export default function CommandMenu({
	components,
	blocks,
	docs = [],
	posts = [],
	enabledHotkeys = false,
}: {
	components: CommandMenuLink[];
	blocks: CommandMenuLink[];
	docs?: CommandMenuLink[];
	posts?: CommandMenuLink[];
	enabledHotkeys?: boolean;
}) {
	const router = useRouter();
	const { setTheme } = useTheme();
	const [click] = useClickSound();

	const handleOpenLink = useCallback(
		(href: string, openInNewTab = false) => {
			if (openInNewTab) {
				window.open(href, "_blank", "noopener");
				return;
			}

			router.push(href as Route);
		},
		[router],
	);

	const handleCopyMark = useCallback(async () => {
		const copied = await copyText(getTentUiMarkSVG());
		if (copied) {
			toast.success("Mark as SVG copied");
			return;
		}

		toast.error("Unable to copy the TentUI mark");
	}, []);

	function createLinkItem(link: CommandLink): SearchCommandItem {
		return {
			id: `${link.href}:${link.title}`,
			title: link.title,
			description: link.description,
			icon: link.icon,
			meta: link.category,
			shortcut: link.shortcut,
			keywords: link.keywords,
			onSelect: () => {
				link.onAfterSelect?.();
				handleOpenLink(link.href, link.openInNewTab);
			},
		};
	}

	const groups: SearchCommandGroup[] = [
		{
			heading: "Menu",
			actionLabel: "Go to page",
			items: MENU_LINKS.map(createLinkItem),
		},
		...(docs.length > 0
			? [
					{
						heading: "Docs",
						actionLabel: "Go to doc",
						items: docs.map((doc) =>
							createLinkItem({
								...doc,
								icon: <BookOpenIcon />,
								keywords: ["docs", "documentation"],
							}),
						),
					},
				]
			: []),
		...(components.length > 0
			? [
					{
						heading: "Components",
						actionLabel: "Go to component",
						items: components.map((component) =>
							createLinkItem({
								...component,
								icon: <BoxIcon />,
								keywords: ["component"],
							}),
						),
					},
				]
			: []),
		...(blocks.length > 0
			? [
					{
						heading: "Blocks",
						actionLabel: "Go to block",
						items: blocks.map((block) =>
							createLinkItem({
								...block,
								icon: <LayoutPanelTopIcon />,
								keywords: ["block"],
							}),
						),
					},
				]
			: []),
		...(posts.length > 0
			? [
					{
						heading: "Blog",
						actionLabel: "Read guide",
						items: posts.map((post) =>
							createLinkItem({
								...post,
								icon: <NewspaperIcon />,
								keywords: ["blog", "guide", "article"],
							}),
						),
					},
				]
			: []),
		{
			heading: "Other",
			actionLabel: "Open link",
			items: OTHER_LINKS.map(createLinkItem),
		},
		{
			heading: "Brand Assets",
			items: [
				{
					title: "Copy Mark as SVG",
					icon: <TentUiMark className="size-4 text-foreground" />,
					actionLabel: "Run command",
					onSelect: handleCopyMark,
				},
				{
					title: "View source code",
					icon: <GitHubIcon />,
					actionLabel: "Open link",
					keywords: ["github", "repository", "source"],
					onSelect: () => {
						trackEvent({
							name: "github_click",
							properties: {
								location: "command_menu",
								repo: GITHUB_REPOSITORY,
							},
						});
						handleOpenLink(`https://github.com/${GITHUB_REPOSITORY}`, true);
					},
				},
			],
		},
		{
			heading: "Theme",
			actionLabel: "Run command",
			items: [
				{
					title: "Light",
					icon: <SunMediumIcon />,
					keywords: ["theme"],
					onBeforeSelect: click,
					onSelect: () => setTheme("light"),
				},
				{
					title: "Dark",
					icon: <MoonStarIcon />,
					keywords: ["theme"],
					onBeforeSelect: click,
					onSelect: () => setTheme("dark"),
				},
				{
					title: "System",
					icon: <MonitorIcon />,
					keywords: ["theme"],
					onBeforeSelect: click,
					onSelect: () => setTheme("system"),
				},
			],
		},
	];

	return (
		<SearchCommand
			defaultActionLabel="Go to page"
			enabledHotkeys={enabledHotkeys}
			footerIcon={<TentUiMark className="size-4 text-foreground" />}
			groups={groups}
		/>
	);
}
