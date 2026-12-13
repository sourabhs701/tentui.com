import { ArrowRight, ArrowUpRight } from "lucide-react";
import type { Route } from "next";
import Image from "next/image";
import { IntentLink as Link } from "@/components/intent-link";
import type { BlogPost } from "@/lib/documents";
import { cn } from "@/lib/utils";

const SECTION = "mx-auto w-full max-w-6xl px-1 py-20 md:py-24";
const SHELL = "rounded-[21px] border bg-muted p-0.5";
const INNER = "rounded-[19px] border bg-background";
const H2 =
	"text-balance font-bold text-2xl tracking-tight sm:text-3xl md:text-4xl";
const LEDE =
	"text-pretty font-medium text-muted-foreground text-sm sm:text-base";
const FOCUS =
	"focus-visible:outline-2 focus-visible:outline-ring focus-visible:outline-offset-2";

const INTRO =
	"Engineering notes on React animation, shadcn/ui patterns, and interaction polish.";

function postHref(post: BlogPost) {
	return `/blog/${post.slug}` as Route;
}

function readMinutes(post: BlogPost) {
	const words = post.content.trim().split(/\s+/).length;
	return Math.max(1, Math.round(words / 220));
}

function AllGuidesLink({ className }: { className?: string }) {
	return (
		<Link
			href="/blog"
			className={cn(
				"group/all inline-flex items-center gap-1 rounded-sm font-medium text-foreground text-sm underline decoration-border underline-offset-4 transition-colors hover:decoration-foreground",
				FOCUS,
				className,
			)}
		>
			All guides
			<ArrowRight
				aria-hidden="true"
				className="size-3.5 text-muted-foreground transition-transform group-hover/all:translate-x-0.5 motion-reduce:transition-none"
			/>
		</Link>
	);
}

function Byline({ post }: { post: BlogPost }) {
	return (
		<span className="flex items-center gap-2 text-muted-foreground text-xs">
			{post.metadata.authorImage ? (
				<Image
					src={post.metadata.authorImage}
					alt=""
					width={20}
					height={20}
					className="size-5 rounded-full border object-cover"
					unoptimized
				/>
			) : null}
			<span className="text-foreground">{post.metadata.author}</span>
			<span aria-hidden="true">·</span>
			<span>{readMinutes(post)} min read</span>
		</span>
	);
}

export function LatestGuides({ posts }: { posts: BlogPost[] }) {
	const shown = posts.slice(0, 3);
	if (shown.length === 0) return null;

	return (
		<section aria-labelledby="latest-guides-heading" className={SECTION}>
			<header className="flex flex-wrap items-end justify-between gap-4">
				<div>
					<h2 id="latest-guides-heading" className={H2}>
						Latest guides
					</h2>
					<p className={cn(LEDE, "mt-2 max-w-xl")}>{INTRO}</p>
				</div>
				<AllGuidesLink />
			</header>

			<div className={cn(SHELL, "mt-10")}>
				<ol className={cn(INNER, "grid overflow-hidden md:grid-cols-3")}>
					{shown.map((post) => (
						<li
							key={post.slug}
							className="border-b last:border-b-0 md:border-r md:border-b-0 md:last:border-r-0"
						>
							<Link
								href={postHref(post)}
								className={cn(
									"group flex h-full flex-col gap-8 p-6 transition-colors hover:bg-muted/60",
									FOCUS,
									"focus-visible:-outline-offset-2",
								)}
							>
								<span className="flex-1">
									<span className="block text-pretty font-semibold text-xl leading-snug tracking-tight">
										{post.metadata.title}
									</span>
									<span className="mt-3 line-clamp-3 block text-pretty text-muted-foreground text-sm leading-relaxed">
										{post.metadata.description}
									</span>
								</span>
								<span className="flex items-center justify-between gap-3">
									<Byline post={post} />
									<ArrowUpRight
										aria-hidden="true"
										className="size-4 text-muted-foreground transition-[color,transform] group-hover:translate-x-0.5 group-hover:-translate-y-0.5 group-hover:text-primary motion-reduce:transition-none"
									/>
								</span>
							</Link>
						</li>
					))}
				</ol>
			</div>
		</section>
	);
}
