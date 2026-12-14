"use client";

import {
	Avatar,
	AvatarFallback,
	AvatarImage,
} from "@tentui.com/ui/components/avatar";
import { cn } from "@tentui.com/ui/lib/utils";
import type { Route } from "next";
import Image from "next/image";
import { useEffect, useLayoutEffect, useMemo, useState } from "react";
import {
	ARCHIVE_SIDEBAR_ROW,
	ArchiveSidebar,
	ArchiveSidebarActiveRail,
} from "@/components/archive-sidebar";
import { IntentLink as Link } from "@/components/intent-link";
import type { BlogPost } from "@/lib/documents";

const ALL_POSTS = "All Posts";
const SERIF =
	"'Iowan Old Style', 'Palatino Linotype', Georgia, Cambria, 'Times New Roman', serif";
const dateFormatter = new Intl.DateTimeFormat("en-US", {
	year: "numeric",
	month: "short",
	day: "2-digit",
	timeZone: "UTC",
});

function formatDate(date: string) {
	return dateFormatter.format(new Date(date));
}

function truncate(text: string, max: number) {
	if (text.length <= max) return text;
	return `${text.slice(0, max).trimEnd()}…`;
}

function initials(name: string) {
	return name
		.replace(/[^a-zA-Z0-9 ]/g, " ")
		.trim()
		.split(/\s+/)
		.slice(0, 2)
		.map((part) => part[0]?.toUpperCase() ?? "")
		.join("");
}

const useIsomorphicLayoutEffect =
	typeof window !== "undefined" ? useLayoutEffect : useEffect;

function readCategory(categories: string[]) {
	const selected = new URLSearchParams(window.location.search).get("category");
	return selected && categories.includes(selected) ? selected : ALL_POSTS;
}

// The selected category lives in `?category=` so filtered views can be shared
// and survive back/forward navigation. The page is prerendered, so the static
// HTML shows "All Posts" and the URL value takes over on the client. The URL
// is read in a layout effect instead of `useSearchParams`, which would need a
// Suspense boundary and make the prerendered HTML ship the whole archive twice
// (fallback + hidden streamed copy).
export function BlogArchive({ posts }: { posts: BlogPost[] }) {
	const categories = useMemo(
		() => [ALL_POSTS, ...new Set(posts.map((post) => post.metadata.category))],
		[posts],
	);
	const [category, setCategoryState] = useState(ALL_POSTS);

	useIsomorphicLayoutEffect(() => {
		setCategoryState(readCategory(categories));
		const onPopState = () => setCategoryState(readCategory(categories));
		window.addEventListener("popstate", onPopState);
		return () => window.removeEventListener("popstate", onPopState);
	}, [categories]);

	const setCategory = (item: string) => {
		setCategoryState(item);
		const params = new URLSearchParams(window.location.search);
		if (item === ALL_POSTS) {
			params.delete("category");
		} else {
			params.set("category", item);
		}
		const query = params.toString();
		// Next.js syncs native history updates with its router, so this keeps
		// back/forward working without a server round trip.
		window.history.pushState(
			null,
			"",
			`${window.location.pathname}${query ? `?${query}` : ""}`,
		);
	};

	return (
		<BlogArchiveView
			posts={posts}
			categories={categories}
			category={category}
			onSelectCategory={setCategory}
		/>
	);
}

function BlogArchiveView({
	posts,
	categories,
	category,
	onSelectCategory,
}: {
	posts: BlogPost[];
	categories: string[];
	category: string;
	onSelectCategory?: (item: string) => void;
}) {
	const featured = posts.find((post) => post.metadata.featured) ?? posts[0];
	const isActiveCategory = (item: string) => item === category;
	const visiblePosts = posts.filter((post) =>
		category === ALL_POSTS
			? post.slug !== featured?.slug
			: post.metadata.category === category,
	);

	return (
		<div className="text-foreground">
			{featured && category === ALL_POSTS ? (
				<FeaturedPost post={featured} />
			) : null}

			<div className="grid grid-cols-1 md:grid-cols-[232px_1fr]">
				<ArchiveSidebar title="Categories" aria-label="Blog categories">
					{categories.map((item) => (
						<li key={item}>
							<button
								type="button"
								onClick={
									onSelectCategory ? () => onSelectCategory(item) : undefined
								}
								aria-pressed={isActiveCategory(item)}
								className={cn(
									ARCHIVE_SIDEBAR_ROW,
									isActiveCategory(item)
										? "bg-primary/10 text-foreground"
										: "text-muted-foreground hover:bg-muted hover:text-foreground",
								)}
							>
								{isActiveCategory(item) ? <ArchiveSidebarActiveRail /> : null}
								{item}
							</button>
						</li>
					))}
				</ArchiveSidebar>

				<section aria-label="Articles" className="min-w-0 py-12">
					{visiblePosts.length > 0 ? (
						<ul className="flex flex-col">
							{visiblePosts.map((post) => (
								<li key={post.slug}>
									<ArticleRow post={post} />
								</li>
							))}
						</ul>
					) : (
						<p className="px-6 py-20 text-center font-mono text-[14px] text-muted-foreground md:px-8">
							No articles in this category yet.
						</p>
					)}
				</section>
			</div>
		</div>
	);
}

function AuthorAvatar({
	post,
	decorative = false,
}: {
	post: BlogPost;
	decorative?: boolean;
}) {
	return (
		<Avatar size="sm" aria-hidden={decorative || undefined}>
			{post.metadata.authorImage ? (
				<AvatarImage
					src={post.metadata.authorImage}
					alt={decorative ? "" : post.metadata.author}
					className="object-contain"
				/>
			) : null}
			<AvatarFallback>{initials(post.metadata.author)}</AvatarFallback>
		</Avatar>
	);
}

function ArticleRow({ post }: { post: BlogPost }) {
	return (
		<Link
			href={`/blog/${post.slug}` as Route}
			className="group mb-2 block rounded-sm px-6 py-2 outline-none transition-colors hover:bg-muted/50 focus-visible:ring-2 focus-visible:ring-ring/50 active:bg-muted/70 md:px-8"
		>
			<div className="flex items-baseline justify-between gap-6">
				<div className="flex items-center gap-2">
					<h2 className="font-medium text-[16px] text-foreground leading-snug tracking-[-0.01em] transition-colors group-hover:text-primary group-hover:underline">
						{post.metadata.title}
					</h2>
					<AuthorAvatar post={post} decorative />
				</div>
				<time
					dateTime={post.metadata.createdAt}
					className="shrink-0 whitespace-nowrap pt-1 text-right font-mono text-[12px] text-muted-foreground tabular-nums"
				>
					{formatDate(post.metadata.createdAt)}
				</time>
			</div>
			<p className="mt-2 line-clamp-1 max-w-2xl text-[14px] text-muted-foreground leading-relaxed">
				{truncate(post.metadata.description, 150)}
			</p>
		</Link>
	);
}

function FeaturedPost({ post }: { post: BlogPost }) {
	const hasImage = Boolean(post.metadata.image);

	return (
		<Link
			href={`/blog/${post.slug}` as Route}
			className="group/cover relative block overflow-hidden bg-[#08090b] outline-none focus-visible:ring-2 focus-visible:ring-ring/70 focus-visible:ring-inset"
		>
			<div className="relative flex flex-col md:block md:aspect-[2.4/1]">
				<div className="relative h-[260px] sm:h-[320px] md:absolute md:inset-0 md:h-auto">
					{post.metadata.image ? (
						<Image
							src={post.metadata.image}
							alt=""
							fill
							sizes="(min-width: 1152px) 1104px, 100vw"
							className="object-cover transition-transform duration-300 ease-[cubic-bezier(0.23,1,0.32,1)] motion-reduce:transition-none motion-safe:[@media(hover:hover)_and_(pointer:fine)]:group-hover/cover:scale-[1.02]"
							fetchPriority="high"
							loading="eager"
						/>
					) : (
						<FeaturedCoverArt />
					)}
					<div
						aria-hidden="true"
						className="pointer-events-none absolute inset-x-0 bottom-0 h-12 bg-gradient-to-t from-[#08090b] to-transparent md:hidden"
					/>
				</div>

				{/* Legibility scrim behind the text on wide screens. */}
				<div
					aria-hidden="true"
					className={cn(
						"pointer-events-none absolute inset-0 hidden md:block",
						hasImage
							? "md:bg-gradient-to-r md:from-black/85 md:via-black/45 md:to-transparent"
							: "md:bg-gradient-to-r md:from-[#08090b] md:via-35% md:via-[#08090b]/80 md:to-60% md:to-transparent",
					)}
				/>

				<div className="relative flex flex-col px-6 pb-8 sm:px-8 md:absolute md:inset-0 md:w-[58%] md:justify-center md:p-12">
					<div className="flex items-center gap-2.5">
						<span className="inline-flex items-center gap-1.5 rounded-full border border-white/10 bg-white/[0.06] py-1 pr-2.5 pl-2 font-mono text-[10.5px] text-white/80 uppercase tracking-[0.16em] backdrop-blur-sm">
							<span className="relative flex size-1.5">
								<span className="absolute inline-flex size-full rounded-full bg-primary opacity-60 motion-safe:animate-ping" />
								<span className="relative inline-flex size-1.5 rounded-full bg-primary" />
							</span>
							Featured
						</span>
						<span className="font-mono text-[10.5px] text-white/45 uppercase tracking-[0.16em]">
							{post.metadata.category}
						</span>
					</div>
					<h2
						className="mt-4 max-w-xl text-balance font-normal text-[1.75rem] text-white leading-[1.08] tracking-[-0.015em] sm:text-[2.1rem] md:mt-5 md:text-[2.5rem]"
						style={{ fontFamily: SERIF }}
					>
						{post.metadata.title}
					</h2>
					<p className="mt-4 line-clamp-2 max-w-md text-[14px] text-white/60 leading-relaxed md:text-[15px]">
						{post.metadata.description}
					</p>
					<div className="mt-7 flex flex-wrap items-center gap-x-5 gap-y-3">
						<div className="flex items-center gap-2.5 font-mono text-[12px] text-white/75">
							<AuthorAvatar post={post} decorative />
							<span>{post.metadata.author}</span>
							<span className="text-white/30">·</span>
							<time dateTime={post.metadata.createdAt}>
								{formatDate(post.metadata.createdAt)}
							</time>
						</div>
						<span className="inline-flex items-center gap-1.5 font-medium text-[13px] text-white">
							Read article
							<span
								aria-hidden="true"
								className="transition-transform duration-200 ease-out motion-safe:group-hover/cover:translate-x-0.5"
							>
								→
							</span>
						</span>
					</div>
				</div>
			</div>
		</Link>
	);
}

const NOISE_SVG =
	"url(\"data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' width='160' height='160'%3E%3Cfilter id='n'%3E%3CfeTurbulence type='fractalNoise' baseFrequency='0.9' numOctaves='2' stitchTiles='stitch'/%3E%3C/filter%3E%3Crect width='100%25' height='100%25' filter='url(%23n)'/%3E%3C/svg%3E\")";

const SPARKLINE =
	"M0 34 L14 30 L28 32 L42 24 L56 26 L70 18 L84 21 L98 12 L112 14 L126 6 L140 8";

/** Designed cover used when a featured post has no photo of its own. */
function FeaturedCoverArt() {
	return (
		<div aria-hidden="true" className="absolute inset-0 overflow-hidden">
			{/* Ambient light */}
			<div className="absolute -top-1/3 right-[-10%] h-[140%] w-[70%] rounded-full bg-[radial-gradient(closest-side,oklch(0.623_0.214_259.815/0.35),transparent)] blur-2xl" />
			<div className="absolute bottom-[-40%] left-[30%] h-[90%] w-[50%] rounded-full bg-[radial-gradient(closest-side,oklch(0.55_0.18_290/0.18),transparent)] blur-2xl" />

			{/* Grid, faded toward the edges */}
			<div
				className="absolute inset-0 opacity-[0.55]"
				style={{
					backgroundImage:
						"linear-gradient(to right, rgba(255,255,255,0.06) 1px, transparent 1px), linear-gradient(to bottom, rgba(255,255,255,0.06) 1px, transparent 1px)",
					backgroundSize: "44px 44px",
					maskImage:
						"radial-gradient(ellipse 60% 75% at 72% 50%, black 30%, transparent 100%)",
					WebkitMaskImage:
						"radial-gradient(ellipse 60% 75% at 72% 50%, black 30%, transparent 100%)",
				}}
			/>

			{/* Floating UI composition */}
			<div className="absolute inset-y-0 right-0 flex w-full items-center justify-center md:w-[52%] md:justify-start">
				<div className="relative h-[290px] w-[350px] origin-center scale-[0.7] transition-transform duration-500 ease-[cubic-bezier(0.23,1,0.32,1)] motion-reduce:transition-none sm:scale-[0.85] lg:scale-100 motion-safe:[@media(hover:hover)_and_(pointer:fine)]:group-hover/cover:-translate-y-1">
					{/* Back card: stat with sparkline */}
					<div className="absolute top-0 left-6 w-[250px] -rotate-[4deg] rounded-xl border border-white/10 bg-white/[0.045] p-4 shadow-[0_30px_60px_-20px_rgba(0,0,0,0.8)] backdrop-blur-md">
						<div className="flex items-center justify-between">
							<span className="font-mono text-[10px] text-white/45 uppercase tracking-[0.14em]">
								Installs
							</span>
							<span className="rounded-full bg-emerald-400/10 px-1.5 py-0.5 font-mono text-[10px] text-emerald-300">
								+18.2%
							</span>
						</div>
						<div className="mt-1.5 font-medium text-[22px] text-white tabular-nums tracking-tight">
							12,480
						</div>
						<svg
							viewBox="0 0 140 40"
							className="mt-2 h-10 w-full overflow-visible"
							fill="none"
						>
							<defs>
								<linearGradient id="featured-spark" x1="0" x2="0" y1="0" y2="1">
									<stop
										offset="0%"
										stopColor="oklch(0.623 0.214 259.815)"
										stopOpacity="0.35"
									/>
									<stop
										offset="100%"
										stopColor="oklch(0.623 0.214 259.815)"
										stopOpacity="0"
									/>
								</linearGradient>
							</defs>
							<path
								d={`${SPARKLINE} L140 40 L0 40 Z`}
								fill="url(#featured-spark)"
							/>
							<path
								d={SPARKLINE}
								stroke="oklch(0.72 0.17 259.815)"
								strokeWidth="1.75"
								strokeLinecap="round"
								strokeLinejoin="round"
							/>
							<circle cx="140" cy="8" r="2.75" fill="white" />
						</svg>
					</div>

					{/* Middle card: segmented control */}
					<div className="absolute top-[112px] right-0 w-[214px] rotate-[3deg] rounded-xl border border-white/10 bg-[#111318]/90 p-3 shadow-[0_30px_60px_-20px_rgba(0,0,0,0.85)] backdrop-blur-md">
						<div className="relative grid grid-cols-3 rounded-lg bg-white/[0.05] p-1 font-medium text-[11px]">
							<span className="absolute inset-y-1 left-[calc(33.333%+2px)] w-[calc(33.333%-4px)] rounded-md bg-white/[0.12] shadow-[inset_0_1px_0_rgba(255,255,255,0.12)]" />
							<span className="relative py-1.5 text-center text-white/45">
								Day
							</span>
							<span className="relative py-1.5 text-center text-white">
								Week
							</span>
							<span className="relative py-1.5 text-center text-white/45">
								Month
							</span>
						</div>
						<div className="mt-3 flex items-center gap-2.5 px-1">
							<span className="relative inline-flex h-[18px] w-8 items-center rounded-full bg-primary p-0.5">
								<span className="ml-auto size-3.5 rounded-full bg-white shadow" />
							</span>
							<span className="text-[11px] text-white/70">
								Reduced motion aware
							</span>
						</div>
					</div>

					{/* Front card: async button */}
					<div className="absolute bottom-0 left-0 flex items-center gap-3 rounded-xl border border-white/10 bg-[#0d0f13]/95 p-2.5 pr-4 shadow-[0_30px_60px_-15px_rgba(0,0,0,0.9)] backdrop-blur-md">
						<span className="inline-flex h-9 items-center gap-2 rounded-lg bg-primary px-3.5 font-medium text-[12.5px] text-white shadow-[inset_0_1px_0_rgba(255,255,255,0.25),0_8px_24px_-8px_oklch(0.623_0.214_259.815/0.8)]">
							<svg
								viewBox="0 0 16 16"
								className="size-3.5 motion-safe:animate-spin"
								fill="none"
							>
								<circle
									cx="8"
									cy="8"
									r="6"
									stroke="currentColor"
									strokeOpacity="0.3"
									strokeWidth="2"
								/>
								<path
									d="M14 8a6 6 0 0 0-6-6"
									stroke="currentColor"
									strokeWidth="2"
									strokeLinecap="round"
								/>
							</svg>
							Deploying
						</span>
						<span className="flex flex-col">
							<span className="text-[11.5px] text-white/85">Async states</span>
							<span className="font-mono text-[10px] text-white/40">
								idle → loading → done
							</span>
						</span>
					</div>
				</div>
			</div>

			{/* Film grain + top hairline */}
			<div
				className="absolute inset-0 opacity-[0.07] mix-blend-overlay"
				style={{ backgroundImage: NOISE_SVG }}
			/>
			<div className="absolute inset-x-0 top-0 h-px bg-gradient-to-r from-transparent via-white/15 to-transparent" />
		</div>
	);
}
