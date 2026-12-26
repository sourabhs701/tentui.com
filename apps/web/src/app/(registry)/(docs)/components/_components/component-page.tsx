import { Button } from "@tentui.com/ui/components/button";
import { Kbd } from "@tentui.com/ui/components/kbd";
import {
	Tooltip,
	TooltipContent,
	TooltipTrigger,
} from "@tentui.com/ui/components/tooltip";
import { Prose } from "@tentui.com/ui/components/typography";
import { getTableOfContents } from "fumadocs-core/content/toc";
import { ArrowLeftIcon, ArrowRightIcon, ArrowUpRightIcon } from "lucide-react";
import type { Metadata, Route } from "next";
import { ComponentDownloads } from "@/components/component-downloads";
import { ComponentViewTracker } from "@/components/component-view-tracker";
import { ComponentViews } from "@/components/component-views";
import { DocShareMenu } from "@/components/doc-share-menu";
import { HireCta, hireLinkForComponent } from "@/components/hire-cta";
import { IntentLink as Link } from "@/components/intent-link";
import { MDX } from "@/components/mdx";
import { DocKeyboardShortcuts } from "@/components/mdx/doc-keyboard-shortcuts";
import { LLMCopyButtonWithViewOptions } from "@/components/mdx/doc-page-actions";
import { TOCInline } from "@/components/mdx/toc-inline";
import { TOCMinimap } from "@/components/mdx/toc-minimap";
import {
	ComponentContentCol,
	ComponentRightCol,
} from "@/components/sidebar/component-page-layout";
import { getComponentCategoryForSlug } from "@/lib/component-category-seo";
import {
	getComponentKeywords,
	getComponentSeoDescription,
	getComponentSeoTitle,
} from "@/lib/component-seo";
import type { Doc } from "@/lib/documents";
import { findNeighbour, getBlogPosts, getComponentDocs } from "@/lib/documents";
import { faqPageJsonLd, getFaqItems } from "@/lib/faq";
import {
	absoluteUrl,
	breadcrumbJsonLd,
	JSON_LD_ID,
	JsonLdScript,
	sourceCodeJsonLdProperties,
} from "@/lib/json-ld";
import { componentOgImage } from "@/lib/og";
import { getRegistryDisplayItem } from "@/lib/registry";
import {
	getBlocksUsingComponent,
	getRelatedComponents,
	getRelatedGuidesForComponent,
} from "@/lib/related-content";
import { TOOLBAR_HIT_AREA, TOOLBAR_PRESS } from "@/lib/toolbar-button";
import { cn } from "@/lib/utils";

function getComponentHref(slug: string): Route {
	return `/components/${slug}` as Route;
}

function getComponentOgImage(doc: Doc) {
	return componentOgImage({
		slug: doc.slug,
		title: doc.metadata.title,
		description: doc.metadata.description,
	});
}

export function getComponentPageMetadata(doc: Doc): Metadata {
	const { title, image, createdAt, updatedAt } = doc.metadata;
	const url = getComponentHref(doc.slug);
	const seoTitle = getComponentSeoTitle(doc);
	const seoDescription = getComponentSeoDescription(doc);
	const ogImage = image || getComponentOgImage(doc);

	return {
		title: { absolute: seoTitle },
		description: seoDescription,
		alternates: { canonical: url },
		openGraph: {
			title: seoTitle,
			description: seoDescription,
			type: "article",
			url,
			publishedTime: new Date(createdAt).toISOString(),
			modifiedTime: new Date(updatedAt).toISOString(),
			images: [{ url: ogImage, width: 1200, height: 630, alt: title }],
		},
		twitter: {
			card: "summary_large_image",
			title: seoTitle,
			description: seoDescription,
			images: [ogImage],
		},
	};
}

function softwareSourceCodeJsonLd(doc: Doc) {
	const url = getComponentHref(doc.slug);
	const ogImage = doc.metadata.image || getComponentOgImage(doc);

	return {
		"@context": "https://schema.org",
		"@type": "SoftwareSourceCode",
		"@id": absoluteUrl(url),
		name: doc.metadata.title,
		description: getComponentSeoDescription(doc),
		image: absoluteUrl(ogImage),
		url: absoluteUrl(url),
		datePublished: new Date(doc.metadata.createdAt).toISOString(),
		dateModified: new Date(doc.metadata.updatedAt).toISOString(),
		keywords: getComponentKeywords(doc).join(", "),
		...sourceCodeJsonLdProperties(),
		isPartOf: {
			"@type": "CollectionPage",
			"@id": absoluteUrl("/components"),
			name: "Components",
			url: absoluteUrl("/components"),
			isPartOf: { "@id": JSON_LD_ID.website },
		},
	};
}

export function ComponentPage({ doc }: { doc: Doc }) {
	const toc = getTableOfContents(doc.content);
	const { previous, next } = findNeighbour(getComponentDocs(), doc.slug);
	const url = getComponentHref(doc.slug);
	const faq = getFaqItems(doc.content);
	const category = getComponentCategoryForSlug(doc.slug);
	const relatedComponents = getRelatedComponents(doc.slug, 4);
	const relatedGuides = getRelatedGuidesForComponent(
		doc.slug,
		3,
		getBlogPosts(),
	);
	const usedInBlocks = getBlocksUsingComponent(doc.slug);
	const hireLink = hireLinkForComponent(
		doc.slug,
		getRegistryDisplayItem(doc.slug)?.dependencies,
	);

	const breadcrumbs = [
		{ name: "Home", href: "/" },
		{ name: "Components", href: "/components" },
		...(category
			? [
					{
						name: category.title,
						href: `/components/category/${category.id}`,
					},
				]
			: []),
		{ name: doc.metadata.title, href: url },
	];

	return (
		<div className="mb-5 flex min-w-0 px-2">
			<div className="mx-auto min-w-0 max-w-4xl">
				<ComponentContentCol>
					<ComponentViewTracker slug={doc.slug} title={doc.metadata.title} />
					<JsonLdScript data={softwareSourceCodeJsonLd(doc)} />
					<JsonLdScript data={breadcrumbJsonLd(breadcrumbs)} />
					{faq.length > 0 ? (
						<JsonLdScript data={faqPageJsonLd(faq, absoluteUrl(url))} />
					) : null}
					<DocKeyboardShortcuts
						previous={previous ? getComponentHref(previous.slug) : null}
						next={next ? getComponentHref(next.slug) : null}
					/>

					<div className="flex items-center justify-between">
						{/* Below `lg` the sidebar toggle sits in the top-left corner, so
						    the link starts after it. A margin, not padding: the link's
						    own box has to clear the toggle too. */}
						<Button
							className="ml-6 h-8 gap-2 border-none px-0 text-muted-foreground tracking-wider hover:text-foreground hover:no-underline sm:ml-8 lg:ml-0"
							variant="link"
							size="sm"
							nativeButton={false}
							render={
								<Link href="/components">
									<ArrowLeftIcon />
									<span className="max-[22.5rem]:sr-only">Components</span>
								</Link>
							}
						/>

						<div className="flex items-center gap-2">
							<LLMCopyButtonWithViewOptions
								markdownUrl={`/components/${doc.slug}.mdx`}
								isComponent
							/>
							<DocShareMenu title={doc.metadata.title} url={url} />

							{previous ? (
								<ComponentNavigationButton
									direction="previous"
									href={getComponentHref(previous.slug)}
									title={previous.metadata.title}
								/>
							) : null}
							{next ? (
								<ComponentNavigationButton
									direction="next"
									href={getComponentHref(next.slug)}
									title={next.metadata.title}
								/>
							) : null}
						</div>
					</div>

					<div className="py-4">
						<p className="mb-3 font-mono text-[11px] text-muted-foreground uppercase tracking-[0.16em]">
							React component for shadcn/ui
						</p>
						<h1
							data-slot="doc-title"
							className="text-balance font-medium text-4xl tracking-tight"
						>
							{doc.metadata.title}
						</h1>
						<div className="mt-3 flex items-center gap-4">
							<ComponentViews slug={doc.slug} />
							<ComponentDownloads slug={doc.slug} />
						</div>
					</div>

					<Prose className="pt-8 [--page-padding:--spacing(4)]">
						<p className="text-muted-foreground">{doc.metadata.description}</p>
						<TOCInline className="xl:hidden" items={toc} />
						<MDX code={doc.content} />
					</Prose>

					<HireCta
						className="mt-10 border-border border-t border-dashed pt-6"
						lead="Want this built into your product? Sourabh Soni makes TentUI and takes fixed-price client work:"
						{...hireLink}
					/>

					{relatedComponents.length > 0 ? (
						<section
							aria-labelledby="related-components"
							className="mt-12 border-border border-t border-dashed pt-8"
						>
							<div className="flex flex-wrap items-baseline justify-between gap-3">
								<h2
									id="related-components"
									className="font-medium text-lg tracking-tight"
								>
									Related components
								</h2>
								{category ? (
									<Link
										href={`/components/category/${category.id}` as Route}
										className="inline-flex items-center gap-1 font-mono text-muted-foreground text-xs transition-colors hover:text-foreground"
									>
										All {category.title.toLowerCase()}
										<ArrowRightIcon aria-hidden="true" className="size-3.5" />
									</Link>
								) : null}
							</div>
							<ul className="mt-4 grid grid-cols-1 gap-2.5 sm:grid-cols-2">
								{relatedComponents.map((component) => (
									<li key={component.name}>
										<Link
											href={getComponentHref(component.name)}
											className="group flex h-full flex-col justify-between rounded-lg border bg-background p-3.5 outline-none transition-colors hover:border-foreground/20 hover:bg-muted/40 focus-visible:ring-2 focus-visible:ring-ring/50"
										>
											<div className="flex items-start justify-between gap-2">
												<span className="font-medium text-foreground text-sm transition-colors group-hover:text-primary">
													{component.title ?? component.name}
												</span>
												<ArrowUpRightIcon
													aria-hidden="true"
													className="mt-0.5 size-3.5 shrink-0 text-muted-foreground transition-transform group-hover:translate-x-0.5 group-hover:-translate-y-0.5 group-hover:text-foreground motion-reduce:transition-none"
												/>
											</div>
											{component.description ? (
												<p className="mt-1.5 line-clamp-2 text-pretty text-muted-foreground text-xs leading-relaxed">
													{component.description}
												</p>
											) : null}
										</Link>
									</li>
								))}
							</ul>
						</section>
					) : null}

					{relatedGuides.length > 0 ? (
						<section
							aria-labelledby="related-guides"
							className="mt-8 border-border border-t border-dashed pt-8"
						>
							<div className="flex flex-wrap items-baseline justify-between gap-3">
								<h2
									id="related-guides"
									className="font-medium text-lg tracking-tight"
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
							<ul className="mt-4 flex flex-col gap-2">
								{relatedGuides.map((post) => (
									<li key={post.slug}>
										<Link
											href={`/blog/${post.slug}` as Route}
											className="group flex items-start justify-between gap-4 rounded-lg border bg-background px-4 py-3 outline-none transition-colors hover:border-foreground/20 hover:bg-muted/40 focus-visible:ring-2 focus-visible:ring-ring/50"
										>
											<div className="min-w-0">
												<span className="block font-medium text-foreground text-sm transition-colors group-hover:text-primary">
													{post.metadata.title}
												</span>
												<p className="mt-1 line-clamp-1 text-pretty text-muted-foreground text-xs">
													{post.metadata.description}
												</p>
											</div>
											<ArrowUpRightIcon
												aria-hidden="true"
												className="mt-0.5 size-3.5 shrink-0 text-muted-foreground transition-transform group-hover:translate-x-0.5 group-hover:-translate-y-0.5 group-hover:text-foreground motion-reduce:transition-none"
											/>
										</Link>
									</li>
								))}
							</ul>
						</section>
					) : null}

					{usedInBlocks.length > 0 ? (
						<section
							aria-labelledby="used-in-blocks"
							className="mt-8 border-border border-t border-dashed pt-8"
						>
							<div className="flex flex-wrap items-baseline justify-between gap-3">
								<h2
									id="used-in-blocks"
									className="font-medium text-lg tracking-tight"
								>
									Used in blocks
								</h2>
								<Link
									href={"/blocks" as Route}
									className="inline-flex items-center gap-1 font-mono text-muted-foreground text-xs transition-colors hover:text-foreground"
								>
									All blocks
									<ArrowRightIcon aria-hidden="true" className="size-3.5" />
								</Link>
							</div>
							<ul className="mt-4 grid grid-cols-1 gap-2.5 sm:grid-cols-2">
								{usedInBlocks.map((block) => (
									<li key={block.name}>
										<Link
											href={block.href as Route}
											className="group flex h-full flex-col justify-between rounded-lg border bg-background p-3.5 outline-none transition-colors hover:border-foreground/20 hover:bg-muted/40 focus-visible:ring-2 focus-visible:ring-ring/50"
										>
											<div className="flex items-start justify-between gap-2">
												<span className="font-medium text-foreground text-sm transition-colors group-hover:text-primary">
													{block.title}
												</span>
												<ArrowUpRightIcon
													aria-hidden="true"
													className="mt-0.5 size-3.5 shrink-0 text-muted-foreground transition-transform group-hover:translate-x-0.5 group-hover:-translate-y-0.5 group-hover:text-foreground motion-reduce:transition-none"
												/>
											</div>
											{block.description ? (
												<p className="mt-1.5 line-clamp-2 text-pretty text-muted-foreground text-xs leading-relaxed">
													{block.description}
												</p>
											) : null}
										</Link>
									</li>
								))}
							</ul>
						</section>
					) : null}

					{previous || next ? (
						<nav
							aria-label="More components"
							className="mt-10 grid gap-2 border-border border-t border-dashed pt-6 sm:grid-cols-2"
						>
							{previous ? (
								<ComponentNavigationLink
									direction="previous"
									href={getComponentHref(previous.slug)}
									title={previous.metadata.title}
								/>
							) : null}
							{next ? (
								<ComponentNavigationLink
									direction="next"
									href={getComponentHref(next.slug)}
									title={next.metadata.title}
								/>
							) : null}
						</nav>
					) : null}
				</ComponentContentCol>
			</div>

			<ComponentRightCol>
				<div className="sticky top-[calc(var(--header-height)+(--spacing(2)))] translate-x-2">
					<TOCMinimap items={toc} />
				</div>
			</ComponentRightCol>
		</div>
	);
}

function ComponentNavigationButton({
	direction,
	href,
	title,
}: {
	direction: "previous" | "next";
	href: Route;
	title: string;
}) {
	const isPrevious = direction === "previous";
	const Icon = isPrevious ? ArrowLeftIcon : ArrowRightIcon;
	const label = isPrevious ? "Previous component" : "Next component";

	return (
		<Tooltip>
			<TooltipTrigger
				render={
					<Button
						className={cn(TOOLBAR_PRESS, TOOLBAR_HIT_AREA)}
						variant="secondary"
						size="icon-sm"
						nativeButton={false}
						render={
							<Link href={href} aria-label={`${label}: ${title}`}>
								<Icon />
							</Link>
						}
					/>
				}
			/>
			<TooltipContent className="pr-2 pl-3">
				<div className="flex items-center gap-3">
					{label}
					<Kbd>
						<Icon />
					</Kbd>
				</div>
			</TooltipContent>
		</Tooltip>
	);
}

function ComponentNavigationLink({
	direction,
	href,
	title,
}: {
	direction: "previous" | "next";
	href: Route;
	title: string;
}) {
	const isPrevious = direction === "previous";
	const Icon = isPrevious ? ArrowLeftIcon : ArrowRightIcon;
	const label = isPrevious ? "Previous component" : "Next component";

	return (
		<Link
			href={href}
			className={cn(
				"group flex min-h-20 touch-manipulation flex-col justify-center rounded-lg px-4 py-3 outline-none transition-colors hover:bg-muted/60 focus-visible:ring-2 focus-visible:ring-ring/50",
				!isPrevious && "sm:col-start-2 sm:items-end sm:text-right",
			)}
		>
			<span className="flex items-center gap-1.5 font-mono text-[11px] text-muted-foreground uppercase tracking-[0.12em]">
				{isPrevious ? <Icon aria-hidden="true" className="size-3.5" /> : null}
				{label}
				{isPrevious ? null : <Icon aria-hidden="true" className="size-3.5" />}
			</span>
			<span className="mt-1.5 line-clamp-1 font-medium text-sm leading-snug transition-colors group-hover:text-primary">
				{title}
			</span>
		</Link>
	);
}
