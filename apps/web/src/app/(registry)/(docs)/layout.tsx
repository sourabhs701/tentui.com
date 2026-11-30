"use client";
import type { Route } from "next";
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

const sidebarComponentItems = sortByTitle(components).map((component) => ({
	title: component.title ?? component.name,
	href: `/components/${component.name}` as Route,
	isNew: isNewRegistryItem(component),
	isUpdated: isUpdatedRegistryItem(component),
}));

// Components with a recorded preview get a hover card in the sidebar.
const sidebarPreviews = Object.fromEntries(
	components
		.filter((component) => typeof component.meta?.video === "string")
		.map((component) => [`/components/${component.name}`, component]),
);

const sidebarGroups = [
	{
		title: "Follow the updates",
		items: [{ title: "X @srbcode", href: "https://x.com/srbcode" }],
	},
	{
		title: "Getting Started",
		items: [
			{ title: "Introduction", href: "/docs" },
			{ title: "Installation", href: "/docs/installation" },
			{ title: "MCP", href: "/docs/mcp" },
		],
	},
	{
		title: "Components",
		newCount: sidebarComponentItems.filter((component) => component.isNew)
			.length,
		items: sidebarComponentItems,
	},
];

export default function ComponentPageLayout({
	children,
}: {
	children: React.ReactNode;
}) {
	return (
		<ComponentPageRoot className="px-2">
			<div className="relative mt-2 flex w-full gap-2 overflow-x-clip">
				<ComponentLeftCol className="max-lg:block max-lg:w-0">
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
