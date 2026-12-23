import {
	Avatar,
	AvatarFallback,
	AvatarImage,
} from "@tentui.com/ui/components/avatar";
import { Button } from "@tentui.com/ui/components/button";
import { Kbd } from "@tentui.com/ui/components/kbd";
import {
	Tooltip,
	TooltipContent,
	TooltipTrigger,
} from "@tentui.com/ui/components/tooltip";
import { Prose } from "@tentui.com/ui/components/typography";
import { getTableOfContents } from "fumadocs-core/content/toc";
import {
	ArrowLeftIcon,
	ArrowRightIcon,
	ArrowUpRightIcon,
	RssIcon,
} from "lucide-react";
import type { Metadata, Route } from "next";
import { DocShareMenu } from "@/components/doc-share-menu";
import { HireCta, hireLinkForPost } from "@/components/hire-cta";
import { GitHubIcon } from "@/components/icons";
import { IntentLink as Link } from "@/components/intent-link";
import { MDX } from "@/components/mdx";
import { DocKeyboardShortcuts } from "@/components/mdx/doc-keyboard-shortcuts";
import { LLMCopyButtonWithViewOptions } from "@/components/mdx/doc-page-actions";
import { TOCInline } from "@/components/mdx/toc-inline";
import { ComponentPageRoot } from "@/components/sidebar/component-page-root";
import { SOURCE_CODE_GITHUB_URL, X_PROFILE_URL } from "@/config/site";
import type { BlogPost } from "@/lib/documents";
import { findNeighbour, getBlogPosts } from "@/lib/documents";
import { faqPageJsonLd, getFaqItems } from "@/lib/faq";
import {
	absoluteUrl,
	breadcrumbJsonLd,
	JSON_LD_ID,
	JsonLdScript,
} from "@/lib/json-ld";
import { simpleOgImage } from "@/lib/og";
import {
	extractComponentMentions,
	getFeaturedComponentsForPost,
	getRelatedPosts,
} from "@/lib/related-content";
import { cn } from "@/lib/utils";
import { CopyButton } from "@/registry/components/copy-button/copy-button";
import { getRegistryItemNamespace } from "@/utils/registry";
import { BlogTableOfContents } from "./blog-table-of-contents";

const dateFormatter = new Intl.DateTimeFormat("en-US", {
	year: "numeric",
	month: "long",
	day: "numeric",
	timeZone: "UTC",
});

const SERIF =
	"'Iowan Old Style', 'Palatino Linotype', Georgia, Cambria, 'Times New Roman', serif";

function getBlogHref(slug: string): Route {
	return `/blog/${slug}` as Route;
}

// Words too common in component names to tie one to a post.
const GENERIC_NAME_WORDS = new Set([
	"animated",
	"button",
	"card",
	"field",
	"input",
	"list",
	"menu",
	"text",
]);

/**
 * The component a guide is about, if it has one: the most-linked component
 * whose name shares a distinctive word with the post's slug. "react-hold-to-
 * confirm-button" is about `hold-to-confirm`; a round-up is about none.
 */
function getSubjectComponent(post: BlogPost) {
	return extractComponentMentions(post.content).find(({ slug }) =>
		slug
			.split("-")
			.some(
				(word) =>
					word.length > 2 &&
					!GENERIC_NAME_WORDS.has(word) &&
					post.slug.includes(word),
			),
	)?.slug;
}

function getBlogOgImage(post: BlogPost) {
	const subject = getSubjectComponent(post);

	return simpleOgImage({
		title: post.metadata.title,
		description: post.metadata.description,
		label: "Blog",
		path: getBlogHref(post.slug),
		previews: subject ? [subject] : undefined,
	});
}

/** Posts about building landing pages point to the landing page service. */
function initials(name: string) {
	return name
		.split(/\s+/)
		.slice(0, 2)
		.map((part) => part[0])
		.join("")
		.toUpperCase();
}

export function getBlogPostMetadata(post: BlogPost): Metadata {
	const {
		title,
		description,
		seoTitle: seoTitleOverride,
		seoDescription: seoDescriptionOverride,
		image,
		createdAt,
		updatedAt,
		author,
	} = post.metadata;
	const seoTitle = seoTitleOverride || title;
	const seoDescription = seoDescriptionOverride || description;
	const url = getBlogHref(post.slug);
	const ogImage = image || getBlogOgImage(post);

	return {
		title: seoTitle,
		description: seoDescription,
		alternates: { canonical: url },
		openGraph: {
			title: seoTitle,
			description: seoDescription,
			type: "article",
			url,
			publishedTime: new Date(createdAt).toISOString(),
			modifiedTime: new Date(updatedAt).toISOString(),
			authors: [author],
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

function articleJsonLd(post: BlogPost) {
	const url = getBlogHref(post.slug);
	const image = post.metadata.image || getBlogOgImage(post);

	return {
		"@context": "https://schema.org",
		"@type": "BlogPosting",
		"@id": absoluteUrl(url),
		mainEntityOfPage: {
			"@type": "WebPage",
			"@id": absoluteUrl(url),
		},
		headline: post.metadata.title,
		description: post.metadata.seoDescription || post.metadata.description,
		image: absoluteUrl(image),
		url: absoluteUrl(url),
		inLanguage: "en-US",
		datePublished: new Date(post.metadata.createdAt).toISOString(),
		dateModified: new Date(post.metadata.updatedAt).toISOString(),
		articleSection: post.metadata.category,
		author: {
			"@type": "Person",
			name: post.metadata.author,
			url: X_PROFILE_URL,
			sameAs: [X_PROFILE_URL, "https://github.com/sourabhs701"],
			image: post.metadata.authorImage
				? absoluteUrl(post.metadata.authorImage)
				: undefined,
		},
		publisher: { "@id": JSON_LD_ID.organization },
		isPartOf: { "@id": JSON_LD_ID.website },
	};
}

export function BlogPostPage({ post }: { post: BlogPost }) {
	const toc = getTableOfContents(post.content);
	const allPosts = getBlogPosts();
	const neighbours = findNeighbour(allPosts, post.slug);
	const previous = neighbours.next;
	const next = neighbours.previous;
	const url = getBlogHref(post.slug);
	const faq = getFaqItems(post.content);
	const featuredComponents = getFeaturedComponentsForPost(post, 4);
	const relatedPosts = getRelatedPosts(post, 3, allPosts);

	return (
		<ComponentPageRoot className="px-2">
			<div className="mx-auto mb-5 flex w-full min-w-0 max-w-6xl items-start px-2">
				<article className="min-w-0 flex-1 py-8 sm:py-12 sm:pr-6 lg:pr-8 xl:pr-12">
					<div className="mx-auto max-w-4xl">
						<JsonLdScript data={articleJsonLd(post)} />
						<JsonLdScript
							data={breadcrumbJsonLd([
								{ name: "Home", href: "/" },
								{ name: "Blog", href: "/blog" },
								{ name: post.metadata.title, href: url },
							])}
						/>
						{faq.length > 0 ? (
							<JsonLdScript data={faqPageJsonLd(faq, absoluteUrl(url))} />
						) : null}
						<DocKeyboardShortcuts
							previous={previous ? getBlogHref(previous.slug) : null}
							next={next ? getBlogHref(next.slug) : null}
						/>

						<div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between sm:gap-4">
							<Button
								className="h-11 w-fit touch-manipulation gap-2 border-none pr-0 text-muted-foreground tracking-wide hover:text-foreground hover:no-underline [@media(hover:hover)_and_(pointer:fine)]:h-7"
								variant="link"
								size="sm"
								nativeButton={false}
								render={
									<Link href={"/blog" as Route}>
										<ArrowLeftIcon />
										All posts
									</Link>
								}
							/>

							<div className="flex items-center justify-between gap-2 sm:justify-start">
								<LLMCopyButtonWithViewOptions
									markdownUrl={`/blog/${post.slug}.mdx`}
								/>
								<DocShareMenu title={post.metadata.title} url={url} />
								{previous ? (
									<BlogNavigationButton
										direction="previous"
										href={getBlogHref(previous.slug)}
										title={previous.metadata.title}
									/>
								) : null}
								{next ? (
									<BlogNavigationButton
										direction="next"
										href={getBlogHref(next.slug)}
										title={next.metadata.title}
									/>
								) : null}
							</div>
						</div>

						<header className="pt-10 pb-8">
							<p className="mb-4 font-mono text-[11px] text-muted-foreground uppercase tracking-[0.16em]">
								{post.metadata.category}
							</p>
							<h1
								data-slot="doc-title"
								className="text-balance font-normal text-4xl leading-[1.08] tracking-[-0.02em] sm:text-5xl"
								style={{ fontFamily: SERIF }}
							>
								{post.metadata.title}
							</h1>
							<p className="mt-5 max-w-2xl text-balance text-lg text-muted-foreground leading-relaxed">
								{post.metadata.description}
							</p>
							<div className="mt-6 flex items-center gap-3">
								<Avatar>
									{post.metadata.authorImage ? (
										<AvatarImage src={post.metadata.authorImage} alt="" />
									) : null}
									<AvatarFallback>
										{initials(post.metadata.author)}
									</AvatarFallback>
								</Avatar>
								<div className="flex flex-wrap items-center gap-x-2 gap-y-1 font-mono text-[11px] text-muted-foreground">
									<span className="text-foreground">
										{post.metadata.author}
									</span>
									<span aria-hidden="true">/</span>
									<time dateTime={post.metadata.createdAt}>
										{dateFormatter.format(new Date(post.metadata.createdAt))}
									</time>
									{post.metadata.updatedAt !== post.metadata.createdAt ? (
										<>
											<span aria-hidden="true">/</span>
											<span>
												Updated{" "}
												{dateFormatter.format(
													new Date(post.metadata.updatedAt),
												)}
											</span>
										</>
									) : null}
								</div>
							</div>
						</header>

						<Prose className="border-border border-t border-dashed pt-8 [--page-padding:--spacing(4)] [&_blockquote]:max-w-[68ch] [&_ol]:max-w-[68ch] [&_p]:max-w-[68ch] [&_ul]:max-w-[68ch]">
							<TOCInline className="lg:hidden" items={toc} />
							<MDX code={post.content} />
						</Prose>

						<HireCta
							className="mt-10 max-w-[68ch] border-border border-t border-dashed pt-6"
							lead={`Want this built into your product? ${post.metadata.author} makes TentUI and takes fixed-price client work:`}
							{...hireLinkForPost(post.slug)}
						/>

						{featuredComponents.length > 0 ? (
							<section
								aria-labelledby="components-in-this-guide"
								className="mt-12 border-border border-t border-dashed pt-8"
							>
								<div className="flex flex-wrap items-baseline justify-between gap-3">
									<h2
										id="components-in-this-guide"
										className="font-medium text-lg tracking-tight"
									>
										Components in this guide
									</h2>
									<Link
										href={"/components" as Route}
										className="inline-flex items-center gap-1 font-mono text-muted-foreground text-xs transition-colors hover:text-foreground"
									>
										All components
										<ArrowRightIcon aria-hidden="true" className="size-3.5" />
									</Link>
								</div>
								<ul className="mt-4 grid grid-cols-1 gap-3 sm:grid-cols-2">
									{featuredComponents.map((component) => {
										const installCommand = `npx shadcn@latest add ${getRegistryItemNamespace(component.name)}`;
										const title = component.title ?? component.name;

										return (
											<li
												key={component.name}
												className="group flex flex-col justify-between overflow-hidden rounded-xl border bg-background transition-colors hover:border-foreground/20"
											>
												<Link
													href={`/components/${component.name}` as Route}
													className="block flex-1 p-4 outline-none focus-visible:ring-2 focus-visible:ring-ring/50 focus-visible:ring-inset"
												>
													<div className="flex items-start justify-between gap-2">
														<h3 className="font-medium text-foreground text-sm transition-colors group-hover:text-primary">
															{title}
														</h3>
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
											</li>
										);
									})}
								</ul>
							</section>
						) : null}

						{relatedPosts.length > 0 ? (
							<section
								aria-labelledby="related-guides"
								className="mt-10 border-border border-t border-dashed pt-8"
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
										All posts
										<ArrowRightIcon aria-hidden="true" className="size-3.5" />
									</Link>
								</div>
								<ul className="mt-4 flex flex-col gap-2">
									{relatedPosts.map((related) => (
										<li key={related.slug}>
											<Link
												href={getBlogHref(related.slug)}
												className="group flex items-start justify-between gap-4 rounded-lg border bg-background px-4 py-3 outline-none transition-colors hover:border-foreground/20 hover:bg-muted/40 focus-visible:ring-2 focus-visible:ring-ring/50"
											>
												<div className="min-w-0">
													<span className="block font-medium text-foreground text-sm transition-colors group-hover:text-primary">
														{related.metadata.title}
													</span>
													<p className="mt-1 line-clamp-1 text-pretty text-muted-foreground text-xs">
														{related.metadata.description}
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

						<div className="mt-8 flex flex-wrap items-center justify-between gap-3 rounded-lg border bg-muted/30 px-4 py-3 text-muted-foreground text-xs">
							<span>Follow new React and shadcn/ui component releases.</span>
							<div className="flex items-center gap-4 font-mono">
								<a
									href="/blog/rss"
									className="inline-flex items-center gap-1.5 text-foreground transition-colors hover:text-primary"
								>
									<RssIcon aria-hidden="true" className="size-3.5" />
									RSS feed
								</a>
								<a
									href={SOURCE_CODE_GITHUB_URL}
									target="_blank"
									rel="noopener noreferrer"
									className="inline-flex items-center gap-1.5 text-foreground transition-colors hover:text-primary"
								>
									<GitHubIcon className="size-3.5" />
									GitHub
								</a>
							</div>
						</div>

						{previous || next ? (
							<nav
								aria-label="More articles"
								className="mt-12 grid gap-2 border-border border-t border-dashed pt-6 sm:grid-cols-2"
							>
								{previous ? (
									<BlogNavigationLink
										direction="previous"
										href={getBlogHref(previous.slug)}
										title={previous.metadata.title}
									/>
								) : null}
								{next ? (
									<BlogNavigationLink
										direction="next"
										href={getBlogHref(next.slug)}
										title={next.metadata.title}
									/>
								) : null}
							</nav>
						) : null}
					</div>
				</article>

				{toc.length > 0 ? (
					<aside className="sticky top-[calc(var(--header-height)+(--spacing(2)))] hidden max-h-[calc(100svh-var(--header-height)-(--spacing(4)))] w-56 shrink-0 overflow-y-auto px-5 py-12 lg:block xl:w-64 xl:px-6">
						<BlogTableOfContents items={toc} />
					</aside>
				) : null}
			</div>
		</ComponentPageRoot>
	);
}

function BlogNavigationButton({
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
	const label = isPrevious ? "Previous post" : "Next post";

	return (
		<Tooltip>
			<TooltipTrigger
				render={
					<Button
						className="size-11 touch-manipulation border-none [@media(hover:hover)_and_(pointer:fine)]:size-7"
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

function BlogNavigationLink({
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
	const label = isPrevious ? "Previous post" : "Next post";

	return (
		<Link
			href={href}
			className={cn(
				"group flex min-h-24 touch-manipulation flex-col justify-center rounded-lg px-4 py-3 outline-none transition-colors hover:bg-muted/60 focus-visible:ring-2 focus-visible:ring-ring/50",
				!isPrevious && "sm:col-start-2 sm:items-end sm:text-right",
			)}
		>
			<span className="flex items-center gap-1.5 font-mono text-[11px] text-muted-foreground uppercase tracking-[0.12em]">
				{isPrevious ? <Icon aria-hidden="true" className="size-3.5" /> : null}
				{label}
				{isPrevious ? null : <Icon aria-hidden="true" className="size-3.5" />}
			</span>
			<span className="mt-2 line-clamp-2 font-medium text-sm leading-snug transition-colors group-hover:text-primary">
				{title}
			</span>
		</Link>
	);
}
