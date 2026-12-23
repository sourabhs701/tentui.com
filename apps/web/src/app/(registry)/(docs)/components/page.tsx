import type { Metadata } from "next";
import { ComponentsGrid } from "@/components/components-grid";
import { getComponentDocs } from "@/lib/documents";
import {
	absoluteUrl,
	breadcrumbJsonLd,
	JSON_LD_ID,
	JsonLdScript,
} from "@/lib/json-ld";
import { simpleOgImage } from "@/lib/og";
import { components } from "@/registry/components/_registry";
import { getComponentGroups } from "./_components/component-groups";
import { ComponentsDirectory } from "./_components/components-directory";

export const dynamic = "force-static";
export const revalidate = false;

const title = "shadcn Components: Free Interactive React UI";
const description = `Browse ${components.length} free, source-available shadcn components for React: buttons, sliders, pickers, menus, sheets, and text animations, each with a live demo.`;
const ogImage = simpleOgImage({
	title: `${components.length} components`,
	description:
		"Free, source-available React components for shadcn/ui, each with a live demo.",
	path: "/components",
	previews: ["contribution-heat", "morph-dialog", "typing-indicator"],
});

export const metadata: Metadata = {
	title,
	description,
	alternates: { canonical: "/components" },
	openGraph: {
		title,
		description,
		url: "/components",
		type: "website",
		images: [{ url: ogImage, width: 1200, height: 630, alt: title }],
	},
	twitter: {
		card: "summary_large_image",
		title,
		description,
		images: [ogImage],
	},
};

function collectionPageJsonLd() {
	const docs = getComponentDocs();

	return {
		"@context": "https://schema.org",
		"@type": "CollectionPage",
		"@id": absoluteUrl("/components"),
		name: title,
		description,
		url: absoluteUrl("/components"),
		mainEntity: {
			"@type": "ItemList",
			numberOfItems: docs.length,
			itemListElement: docs.map((doc, index) => ({
				"@type": "ListItem",
				position: index + 1,
				name: doc.metadata.title,
				url: absoluteUrl(`/components/${doc.slug}`),
			})),
		},
		isPartOf: { "@id": JSON_LD_ID.website },
	};
}

export default function ComponentsPage() {
	return (
		<>
			<JsonLdScript data={collectionPageJsonLd()} />
			<JsonLdScript
				data={breadcrumbJsonLd([
					{ name: "Home", href: "/" },
					{ name: "Components", href: "/components" },
				])}
			/>

			<ComponentsGrid />
			<ComponentsDirectory groups={getComponentGroups(components)} />
		</>
	);
}
