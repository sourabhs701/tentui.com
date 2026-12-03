import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { type ComponentType, cache } from "react";

import { PreviewReturnBar } from "@/app/(preview)/preview/_components/preview-return-bar";
import { previewRobots } from "@/app/(preview)/preview/preview-robots";
import { getComponentDocs } from "@/lib/documents";
import { absoluteUrl } from "@/lib/json-ld";
import { getRegistryItem, type RegistryDisplayItem } from "@/lib/registry";
import { cn } from "@/lib/utils";
import { Index } from "@/registry/__index__";

type PreviewIndexItem = {
	name: string;
	type: string;
	component?: ComponentType;
};

const previewIndex = Index as Record<string, PreviewIndexItem>;

export const dynamic = "force-static";
export const dynamicParams = false;
export const revalidate = false;

const getCachedRegistryItem = cache(getRegistryItem);

function getPreviewReturnTarget(item: RegistryDisplayItem): {
	href: string;
	label: string;
} {
	if (item.type === "registry:block") {
		const category = item.categories?.[0];
		return {
			href: category
				? `/blocks/${category}#${item.name}`
				: `/blocks#${item.name}`,
			label: item.title ?? item.name,
		};
	}

	const componentDocs = getComponentDocs();
	const docsBySlug = new Map(componentDocs.map((doc) => [doc.slug, doc]));

	for (const dependency of item.registryDependencies ?? []) {
		const match = /\/r\/([^/]+)\.json$/.exec(dependency);
		const doc = match ? docsBySlug.get(match[1]) : undefined;
		if (doc) {
			return {
				href: `/components/${doc.slug}`,
				label: doc.metadata.title,
			};
		}
	}

	let bestPrefixMatch: (typeof componentDocs)[number] | undefined;
	for (const doc of componentDocs) {
		if (
			(item.name === doc.slug || item.name.startsWith(`${doc.slug}-`)) &&
			(!bestPrefixMatch || doc.slug.length > bestPrefixMatch.slug.length)
		) {
			bestPrefixMatch = doc;
		}
	}

	if (bestPrefixMatch) {
		return {
			href: `/components/${bestPrefixMatch.slug}`,
			label: bestPrefixMatch.metadata.title,
		};
	}

	return {
		href: "/components",
		label: "Components",
	};
}

export function generateStaticParams() {
	return Object.values(previewIndex)
		.filter((item) =>
			["registry:block", "registry:example"].includes(item.type),
		)
		.map((item) => ({ name: item.name }));
}

export async function generateMetadata({
	params,
}: {
	params: Promise<{ name: string }>;
}): Promise<Metadata> {
	const { name } = await params;
	const item = await getCachedRegistryItem(name);

	if (!item) return {};

	const title = item.title || item.name;
	const description = item.description || "A production-ready React block.";
	const url = `/preview/${item.name}`;
	const ogImage = `/og/simple?title=${encodeURIComponent(title)}&description=${encodeURIComponent(description)}`;

	return {
		title,
		description,
		openGraph: {
			title,
			description,
			url: absoluteUrl(url),
			type: "website",
			images: [
				{ url: absoluteUrl(ogImage), width: 1200, height: 630, alt: title },
			],
		},
		twitter: {
			card: "summary_large_image",
			title,
			description,
			images: [absoluteUrl(ogImage)],
		},
		robots: previewRobots,
	};
}

export default async function PreviewPage({
	params,
}: {
	params: Promise<{ name: string }>;
}) {
	const { name } = await params;
	const item = await getCachedRegistryItem(name);
	const Component = previewIndex[name]?.component;

	if (!item || !Component) notFound();

	const returnTarget = getPreviewReturnTarget(item);

	return (
		<div className={cn("style-preview min-h-svh", item.meta?.previewClassName)}>
			<Component />
			<PreviewReturnBar href={returnTarget.href} label={returnTarget.label} />
		</div>
	);
}
