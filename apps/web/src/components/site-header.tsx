import { Separator } from "@tentui.com/ui/components/separator";
import type { Route } from "next";
import dynamic from "next/dynamic";
import { Suspense } from "react";
import { IntentLink as Link } from "@/components/intent-link";

import { GITHUB_REPOSITORY, MAIN_NAV, MOBILE_NAV } from "@/config/site";
import { getBlogPosts, getDocs } from "@/lib/documents";

const SiteHeaderSearchCommand = dynamic(
	() => import("@/components/command-menu"),
);
const BrandContextMenu = dynamic(
	() => import("@/components/brand-context-menu"),
);

import { cn } from "@/lib/utils";
import { HeaderSponsor } from "./header-sponsor";
import Marker from "./marker";
import { NavItemGitHub } from "./nav-item-github";
import {
	headerCommandBlocks,
	headerCommandComponents,
} from "./site-header-data";
import { SiteMobileNav } from "./site-mobile-nav";
import { SiteNavigation } from "./site-navigation";
import { SiteThemeToggle } from "./site-theme-toggle";
import { TentUiMark } from "./tentui-mark";

type SiteHeaderProps = {
	showGutters?: boolean;
};

export function SiteHeader({ showGutters = true }: SiteHeaderProps) {
	const headerCommandDocs = getDocs().map((doc) => ({
		title: doc.metadata.title,
		description: doc.metadata.description,
		href: (doc.slug === "introduction"
			? "/docs"
			: `/docs/${doc.slug}`) as Route,
	}));

	const headerCommandPosts = getBlogPosts().map((post) => ({
		title: post.metadata.title,
		description: post.metadata.description,
		category: post.metadata.category,
		href: `/blog/${post.slug}` as Route,
	}));

	return (
		// The before: layer paints the page background above the header. iOS Safari
		// shifts the sticky header a few px while its toolbar collapses/expands and
		// during rubber-banding; without it, content scrolls through that gap and
		// the header looks like it is shaking.
		<header className="sticky top-0 z-50 mt-2 max-w-screen overflow-x-clip bg-background before:pointer-events-none before:absolute before:inset-x-0 before:bottom-full before:h-screen before:bg-background">
			<div
				className={cn(
					"relative isolate mx-auto w-full px-2",
					showGutters &&
						"border-border lg:w-[calc(100%-4rem)] lg:border-x lg:border-dashed",
				)}
			>
				{showGutters && (
					<>
						<HeaderGutterGrain />
						<Marker position="bottom-left" className="hidden lg:block" />
						<Marker position="bottom-right" className="hidden lg:block" />
						<Marker position="top-left" className="hidden lg:block" />
						<Marker position="top-right" className="hidden lg:block" />
					</>
				)}
				<div
					className={cn(
						"relative mx-auto max-w-6xl group-has-data-[slot=layout-wide]/layout:container",
						"border-border border-x border-dashed",
					)}
				>
					<HeaderSectionGrain />
					<div className="screen-line-top screen-line-bottom mx-auto flex h-(--header-height) items-center gap-2 border-line px-2 group-has-data-[slot=layout-wide]/layout:container after:z-1 after:bg-border group-has-data-[slot=layout-6xl]/layout:max-w-6xl sm:gap-4">
						<BrandContextMenu>
							<Link href="/" aria-label="TentUI home">
								<TentUiMark className="size-6 w-auto shrink-0 text-primary" />
							</Link>
						</BrandContextMenu>

						<SiteNavigation items={MAIN_NAV} className="max-sm:hidden" />
						<div className="flex-1" />

						<div className="flex items-center max-sm:*:data-[slot=command-menu-trigger]:hidden">
							<HeaderSponsor />
							<Separator
								orientation="vertical"
								className="mx-2 data-vertical:h-5 data-vertical:self-center"
							/>
							<SiteHeaderSearchCommand
								components={headerCommandComponents}
								blocks={headerCommandBlocks}
								docs={headerCommandDocs}
								posts={headerCommandPosts}
								enabledHotkeys
							/>
							<Separator
								orientation="vertical"
								className="mx-2 hidden data-vertical:h-5 data-vertical:self-center sm:block"
							/>
							<SiteThemeToggle />
							<SiteMobileNav items={MOBILE_NAV} className="ml-1 sm:hidden" />
						</div>
					</div>
					<Marker position="bottom-left" />
					<Marker position="bottom-right" />
					<Marker position="top-left" />
					<Marker position="top-right" />
				</div>
			</div>
		</header>
	);
}

function HeaderSectionGrain() {
	return (
		<div
			aria-hidden="true"
			// Hidden on phones: re-rasterizing the SVG-noise tile inside a sticky
			// layer on every scroll frame makes mobile Safari stutter.
			className="film-grain pointer-events-none absolute inset-0 -z-10 opacity-[0.12] max-sm:hidden dark:opacity-[0.06]"
		/>
	);
}

function HeaderGutterGrain() {
	return (
		<div
			aria-hidden="true"
			className="pointer-events-none absolute inset-0 -z-10 hidden lg:block"
		>
			<span className="film-grain absolute inset-y-0 left-0 w-[calc((100%-72rem)/2)] opacity-[0.06] dark:opacity-[0.03]" />
			<span className="film-grain absolute inset-y-0 right-0 w-[calc((100%-72rem)/2)] opacity-[0.06] dark:opacity-[0.03]" />
		</div>
	);
}
