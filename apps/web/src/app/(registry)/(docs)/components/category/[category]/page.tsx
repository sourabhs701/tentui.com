import { ArrowLeftIcon, ArrowRightIcon, ArrowUpRightIcon } from "lucide-react";
import type { Metadata, Route } from "next";
import { notFound } from "next/navigation";
import { COMPONENT_GROUP_DEFINITIONS } from "@/app/(registry)/(docs)/components/_components/component-groups";
import { ComponentPreviewImage } from "@/components/component-preview-media";
import { IntentLink as Link } from "@/components/intent-link";
import {
	COMPONENT_CATEGORIES,
	getComponentCategoryById,
	getComponentCategoryCopy,
} from "@/lib/component-category-seo";
import { getBlogPosts } from "@/lib/documents";
import { faqPageJsonLd } from "@/lib/faq";
import { absoluteUrl, breadcrumbJsonLd, JsonLdScript } from "@/lib/json-ld";
import { simpleOgImage } from "@/lib/og";
import { getRelatedGuidesForCategory } from "@/lib/related-content";
import { components as registryComponents } from "@/registry/components/_registry";
import { CopyButton } from "@/registry/components/copy-button/copy-button";
import { getRegistryItemNamespace } from "@/utils/registry";

export const dynamic = "force-static";
export const dynamicParams = false;
export const revalidate = false;

export function generateStaticParams() {
	return COMPONENT_CATEGORIES.map((category) => ({ category: category.id }));
}

export async function generateMetadata({
	params,
}: {
	params: Promise<{ category: string }>;
}): Promise<Metadata> {
	const { category } = await params;
	const item = getComponentCategoryById(category);

	if (!item) return {};

	const url = `/components/category/${item.id}`;
	const ogImage = simpleOgImage({
		title: item.title,
		description: item.seoDescription,
		label: "Components",
		path: url,
	});

	return {
		title: item.seoTitle,
		description: item.seoDescription,
		alternates: { canonical: url },
		openGraph: {
			title: item.seoTitle,
			description: item.seoDescription,
			url: absoluteUrl(url),
			type: "website",
			images: [
				{
					url: absoluteUrl(ogImage),
					width: 1200,
					height: 630,
					alt: item.title,
				},
			],
		},
		twitter: {
			card: "summary_large_image",
			title: item.seoTitle,
			description: item.seoDescription,
			images: [absoluteUrl(ogImage)],
		},
	};
}

export default async function ComponentCategoryPage({
	params,
}: {
	params: Promise<{ category: string }>;
}) {
	const { category } = await params;
	const categoryItem = getComponentCategoryById(category);

	if (!categoryItem) notFound();

	const group = COMPONENT_GROUP_DEFINITIONS.find(
		(definition) => definition.id === categoryItem.id,
	);
	if (!group) notFound();

	const componentsByName = new Map(
		registryComponents.map((item) => [item.name, item]),
	);
	const items = group.components.flatMap((slug) => {
		const item = componentsByName.get(slug);
		return item ? [item] : [];
	});

	const categoryUrl = `/components/category/${categoryItem.id}`;
	const copy = getComponentCategoryCopy(categoryItem, items);
	const relatedGuides = getRelatedGuidesForCategory(
		categoryItem.id,
		categoryItem.relatedGuideSlugs,
		4,
		getBlogPosts(),
	);
	const siblingCategories = COMPONENT_CATEGORIES.filter(
		(candidate) => candidate.id !== categoryItem.id,
	);
	const groupCounts = new Map(
		COMPONENT_GROUP_DEFINITIONS.map((definition) => [
			definition.id,
			definition.components.length,
		]),
	);

	return (
		<div className="mx-auto max-w-5xl px-2 pb-16">
			<JsonLdScript
				data={{
					"@context": "https://schema.org",
					"@type": "CollectionPage",
					"@id": absoluteUrl(categoryUrl),
					name: categoryItem.heading,
					description: categoryItem.seoDescription,
					url: absoluteUrl(categoryUrl),
					mainEntity: {
						"@type": "ItemList",
						numberOfItems: items.length,
						itemListElement: items.map((component, index) => ({
							"@type": "ListItem",
							position: index + 1,
							name: component.title ?? component.name,
							description: component.description,
							url: absoluteUrl(`/components/${component.name}`),
						})),
					},
					isPartOf: { "@id": absoluteUrl("/components") },
				}}
			/>
			<JsonLdScript
				data={breadcrumbJsonLd([
					{ name: "Home", href: "/" },
					{ name: "Components", href: "/components" },
					{ name: categoryItem.title, href: categoryUrl },
				])}
			/>
			{copy.faq.length > 0 ? (
				<JsonLdScript
					data={faqPageJsonLd(copy.faq, absoluteUrl(categoryUrl))}
				/>
			) : null}

			{/* Below `lg` the sidebar toggle sits in the top-left corner, so the
			    link starts after it and matches its height. */}
			<div className="max-lg:flex max-lg:pl-8 lg:pt-2">
				<Link
					href={"/components" as Route}
					className="inline-flex items-center gap-1.5 text-muted-foreground text-sm transition-colors hover:text-foreground focus-visible:outline-2 focus-visible:outline-ring focus-visible:outline-offset-2 max-lg:h-8"
				>
					<ArrowLeftIcon aria-hidden="true" className="size-3.5" />
					All components
				</Link>
			</div>

			<header className="border-line border-b py-8 sm:py-10">
				<p className="mb-3 font-mono text-[11px] text-muted-foreground uppercase tracking-[0.16em]">
					Component category · {items.length}{" "}
					{items.length === 1 ? "component" : "components"}
				</p>
				<h1 className="max-w-3xl text-balance font-medium text-3xl tracking-tight sm:text-4xl">
					{categoryItem.heading}
				</h1>
				<p className="mt-4 max-w-2xl text-pretty text-muted-foreground leading-relaxed">
					{copy.intro}
					{copy.installCommand ? (
						<>
							{" "}
							Install {items.length === 1 ? "it" : "one"} with{" "}
							<code className="rounded-md border bg-muted px-1.5 py-0.5 font-mono text-[0.85em] text-foreground">
								{copy.installCommand}
							</code>{" "}
							after{" "}
							<Link
								href={"/docs/installation" as Route}
								className="font-medium text-foreground underline underline-offset-4 transition-colors hover:text-primary"
							>
								adding the TentUI registry
							</Link>
							, then customize the source in your project.
						</>
					) : null}
				</p>
			</header>

			<section aria-labelledby="category-components" className="py-10">
				<h2 id="category-components" className="sr-only">
					{categoryItem.title} components
				</h2>
				<div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3">
					{items.map((component) => {
						const installCommand = `npx shadcn@latest add ${getRegistryItemNamespace(component.name)}`;
						const title = component.title ?? component.name;

						return (
							<article
								key={component.name}
								className="group flex flex-col overflow-hidden rounded-xl border bg-background transition-colors hover:border-foreground/20"
							>
								<Link
									href={`/components/${component.name}` as Route}
									className="flex flex-1 flex-col outline-none focus-visible:ring-2 focus-visible:ring-ring/50 focus-visible:ring-inset"
								>
									{typeof component.meta?.image === "string" ? (
										<div className="relative aspect-[4/3] w-full overflow-hidden border-b bg-muted">
											<ComponentPreviewImage
												component={component}
												sizes="(min-width: 1024px) 30vw, (min-width: 640px) 48vw, 100vw"
											/>
										</div>
									) : null}
									<div className="flex flex-1 flex-col p-4">
										<div className="flex items-start justify-between gap-2">
											<h3 className="font-medium text-base text-foreground tracking-tight transition-colors group-hover:text-primary">
												{title}
											</h3>
											<ArrowUpRightIcon
												aria-hidden="true"
												className="mt-0.5 size-4 shrink-0 text-muted-foreground transition-transform group-hover:translate-x-0.5 group-hover:-translate-y-0.5 group-hover:text-foreground motion-reduce:transition-none"
											/>
										</div>
										{component.description ? (
											<p className="mt-1.5 line-clamp-3 text-pretty text-muted-foreground text-sm leading-relaxed">
												{component.description}
											</p>
										) : null}
									</div>
								</Link>

								<div className="flex items-center gap-1.5 border-t bg-muted/40 py-1.5 pr-1.5 pl-3">
									<code className="min-w-0 flex-1 truncate font-mono text-[11px] text-muted-foreground">
										{installCommand}
									</code>
									<CopyButton
										aria-label={`Copy install command for ${title}`}
										className="size-7 shrink-0 rounded-md border-none text-muted-foreground [&_svg:not([class*='size-'])]:size-3.5"
										size="icon-xs"
										text={installCommand}
										variant="ghost"
									/>
								</div>
							</article>
						);
					})}
				</div>
			</section>

			{relatedGuides.length > 0 ? (
				<section
					aria-labelledby="category-guides"
					className="border-line border-t py-10"
				>
					<div className="flex items-baseline justify-between gap-4">
						<h2
							id="category-guides"
							className="text-balance font-medium text-xl tracking-tight"
						>
							Related guides
						</h2>
						<Link
							href={"/blog" as Route}
							className="inline-flex items-center gap-1 font-mono text-muted-foreground text-xs transition-colors hover:text-foreground"
						>
							All guides
							<ArrowRightIcon aria-hidden="true" className="size-3.5" />
						</Link>
					</div>
					<ul className="mt-5 grid grid-cols-1 gap-3 sm:grid-cols-2">
						{relatedGuides.map((post) => (
							<li key={post.slug}>
								<Link
									href={`/blog/${post.slug}` as Route}
									className="group flex h-full flex-col justify-between rounded-xl border bg-background p-4 outline-none transition-colors hover:border-foreground/20 hover:bg-muted/30 focus-visible:ring-2 focus-visible:ring-ring/50"
								>
									<div>
										<span className="font-mono text-[11px] text-muted-foreground uppercase tracking-[0.14em]">
											{post.metadata.category}
										</span>
										<h3 className="mt-1.5 font-medium text-foreground text-sm leading-snug transition-colors group-hover:text-primary">
											{post.metadata.title}
										</h3>
										<p className="mt-1.5 line-clamp-2 text-pretty text-muted-foreground text-xs leading-relaxed">
											{post.metadata.description}
										</p>
									</div>
								</Link>
							</li>
						))}
					</ul>
				</section>
			) : null}

			<nav
				aria-label="Other component categories"
				className="border-line border-t py-10"
			>
				<h2 className="text-balance font-medium text-xl tracking-tight">
					Explore other categories
				</h2>
				<ul className="mt-5 grid grid-cols-1 gap-2.5 sm:grid-cols-2 lg:grid-cols-3">
					{siblingCategories.map((sibling) => {
						const count = groupCounts.get(sibling.id) ?? 0;
						return (
							<li key={sibling.id}>
								<Link
									href={`/components/category/${sibling.id}` as Route}
									className="group flex items-center justify-between gap-3 rounded-lg border px-3.5 py-2.5 outline-none transition-colors hover:border-foreground/20 hover:bg-muted/40 focus-visible:ring-2 focus-visible:ring-ring/50"
								>
									<span className="font-medium text-foreground text-sm transition-colors group-hover:text-primary">
										{sibling.title}
									</span>
									<span className="shrink-0 font-mono text-muted-foreground text-xs tabular-nums">
										{count}
									</span>
								</Link>
							</li>
						);
					})}
				</ul>
			</nav>

			{copy.faq.length > 0 ? (
				<section aria-labelledby="faq" className="border-line border-t pt-10">
					<h2
						id="faq"
						className="scroll-mt-14 text-balance font-medium text-2xl tracking-tight"
					>
						FAQ
					</h2>
					<div className="mt-6 flex max-w-3xl flex-col gap-6">
						{copy.faq.map((faqItem) => (
							<div key={faqItem.question}>
								<h3 className="font-medium text-base">{faqItem.question}</h3>
								<p className="mt-2 text-pretty text-muted-foreground leading-relaxed">
									{faqItem.answer}
								</p>
							</div>
						))}
					</div>
				</section>
			) : null}
		</div>
	);
}
