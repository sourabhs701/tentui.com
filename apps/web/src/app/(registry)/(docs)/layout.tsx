"use client";
import type { Route } from "next";
import { getComponentGroups } from "@/app/(registry)/(docs)/components/_components/component-groups";
import { Sidebar, SidebarContent } from "@/components/sidebar";
import { ComponentLeftCol } from "@/components/sidebar/component-page-layout";
import { ComponentPageRoot } from "@/components/sidebar/component-page-root";
import { components } from "@/registry/components/_registry";
import { isNewRegistryItem, isUpdatedRegistryItem } from "@/utils/registry";

function sortByTitle<T extends { name: string; title?: string }>(items: T[]) {
	return [...items].sort((a, b) =>
		(a.title ?? a.name).localeCompare(b.title ?? b.name, "en", {
			sensitivity: "base",
		}),
	);
}

function toSidebarItem(component: (typeof components)[number]) {
	return {
		title: component.title ?? component.name,
		href: `/components/${component.name}` as Route,
		isNew: isNewRegistryItem(component),
		isUpdated: isUpdatedRegistryItem(component),
	};
}

// One sidebar section per component category, like "Text Animations".
const sidebarCategoryGroups = getComponentGroups(components).map((group) => {
	const items = sortByTitle(group.components).map(toSidebarItem);
	return {
		title: group.navTitle,
		newCount: items.filter((item) => item.isNew).length,
		items,
	};
});

// Components with a recorded preview get a hover card in the sidebar.
const sidebarPreviews = Object.fromEntries(
	components
		.filter((component) => typeof component.meta?.video === "string")
		.map((component) => [`/components/${component.name}`, component]),
);

const sidebarGroups = [
	{
		title: "Getting Started",
		items: [
			{ title: "Introduction", href: "/docs" },
			{ title: "Installation", href: "/docs/installation" },
			{ title: "MCP", href: "/docs/mcp" },
		],
	},
	...sidebarCategoryGroups,
	// Last, so the list opens on the docs instead of a promo link.
	{
		title: "Updates",
		items: [{ title: "@srbcode on X", href: "https://x.com/srbcode" }],
	},
];

export default function ComponentPageLayout({
	children,
}: {
	children: React.ReactNode;
}) {
	return (
		// Same width rule as the site header (an 8px gutter outside a `container`
		// box), so the content lines up with the header's dashed edges at every
		// width instead of sitting 8px inside them.
		<ComponentPageRoot className="mx-auto w-full max-w-[calc(100vw-1rem)]">
			<div className="relative mt-2 flex w-full overflow-x-clip lg:gap-2">
				{/* On mobile this zero-size column sticks under the header so the
				    sidebar trigger inside it stays reachable while scrolling. */}
				<ComponentLeftCol className="max-lg:sticky max-lg:top-[calc(var(--header-height)+(--spacing(2)))] max-lg:z-20 max-lg:block max-lg:size-0 max-lg:self-start">
					<Sidebar>
						<SidebarContent groups={sidebarGroups} previews={sidebarPreviews} />
					</Sidebar>
				</ComponentLeftCol>

				<div
					className="z-0 h-full min-h-full w-full min-w-0 flex-1"
					data-slot="docs-content"
				>
					{children}
				</div>
			</div>
		</ComponentPageRoot>
	);
}
