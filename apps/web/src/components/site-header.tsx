import type { Route } from "next";
import dynamic from "next/dynamic";
import { IntentLink as Link } from "@/components/intent-link";

import { MAIN_NAV, MOBILE_NAV } from "@/config/site";
import { getBlogPosts, getDocs } from "@/lib/documents";

const SiteHeaderSearchCommand = dynamic(
	() => import("@/components/command-menu"),
);
const BrandContextMenu = dynamic(
	() => import("@/components/brand-context-menu"),
);

import { cn } from "@/lib/utils";
import { HeaderSponsor } from "./header-sponsor";
import {
	headerCommandBlocks,
	headerCommandComponents,
} from "./site-header-data";
import { SiteMobileNav } from "./site-mobile-nav";
import { SiteNavigation } from "./site-navigation";
import { SiteThemeToggle } from "./site-theme-toggle";
import { TentUiMark } from "./tentui-mark";

type SiteHeaderProps = {
	/** Registry pages run wider than the 72rem marketing column. */
	wide?: boolean;
};

export function SiteHeader({ wide = false }: SiteHeaderProps) {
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
		<header className="sticky top-0 z-50 max-w-screen border-b bg-background before:pointer-events-none before:absolute before:inset-x-0 before:bottom-full before:h-screen before:bg-background">
			<div
				className={cn(
					"flex h-(--header-height) items-center gap-3 sm:gap-6",
					wide ? "container mx-auto px-4 lg:px-2" : "site-container",
				)}
			>
				{/* The context-menu trigger replaces its child's className, so it
				    wraps a bare span and the link keeps its own styles. */}
				<BrandContextMenu>
					<span>
						<Link
							href="/"
							aria-label="TentUI home"
							className="flex items-center gap-2 rounded-md outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-4 focus-visible:ring-offset-background"
						>
							<TentUiMark className="h-5 w-auto shrink-0 text-primary" />
							<span
								className="font-semibold text-[15px] tracking-tight"
								translate="no"
							>
								TentUI
							</span>
						</Link>
					</span>
				</BrandContextMenu>

				<SiteNavigation items={MAIN_NAV} className="max-sm:hidden" />
				<div className="flex-1" />

				<div className="flex items-center gap-1 max-sm:*:data-[slot=command-menu-trigger]:hidden">
					<HeaderSponsor className="max-sm:hidden" />
					<span
						aria-hidden="true"
						className="mx-2 h-4 w-px bg-border max-sm:hidden"
					/>
					<SiteHeaderSearchCommand
						components={headerCommandComponents}
						blocks={headerCommandBlocks}
						docs={headerCommandDocs}
						posts={headerCommandPosts}
						enabledHotkeys
					/>
					<SiteThemeToggle />
					<SiteMobileNav items={MOBILE_NAV} className="sm:hidden" />
				</div>
			</div>
		</header>
	);
}
