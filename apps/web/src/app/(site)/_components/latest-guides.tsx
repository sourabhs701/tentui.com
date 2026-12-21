import { ArrowUpRight } from "lucide-react";
import type { Route } from "next";
import Image from "next/image";
import { IntentLink as Link } from "@/components/intent-link";
import { TentUiMark } from "@/components/tentui-mark";
import type { BlogPost } from "@/lib/documents";
import { cn } from "@/lib/utils";

// Same shell as the component cards above.
const SHELL =
	"group rounded-[21px] border bg-muted transition-colors hover:bg-accent focus-visible:outline-2 focus-visible:outline-ring focus-visible:outline-offset-2";

function readMinutes(post: BlogPost) {
	const words = post.content.trim().split(/\s+/).length;
	return Math.max(1, Math.round(words / 220));
}

function CardArrow() {
	return (
		<ArrowUpRight
			aria-hidden="true"
			className="size-5 shrink-0 text-primary transition-transform group-hover:translate-x-0.5 group-hover:-translate-y-0.5 motion-reduce:transition-none"
		/>
	);
}

function GuideCard({
	post,
	large,
	className,
}: {
	post: BlogPost;
	large?: boolean;
	className?: string;
}) {
	const { title, description, author, authorImage } = post.metadata;

	return (
		<li className={cn("flex min-w-0", className)}>
			<Link
				href={`/blog/${post.slug}` as Route}
				className={cn(SHELL, "flex w-full min-w-0 flex-col p-0.5")}
			>
				<div
					className={cn(
						"relative flex min-h-52 flex-1 flex-col justify-end overflow-hidden rounded-[19px] border bg-background p-5",
						large && "sm:min-h-80 sm:p-8",
					)}
				>
					{large ? (
						<TentUiMark className="pointer-events-none absolute top-8 right-8 h-32 w-auto text-primary opacity-15 max-sm:hidden" />
					) : null}
					<h3
						className={cn(
							"relative text-balance font-semibold text-xl leading-snug tracking-tight",
							large &&
								"sm:max-w-xl sm:text-pretty sm:text-4xl sm:leading-[1.1]",
						)}
					>
						{title}
					</h3>
					<p
						className={cn(
							"relative mt-2 line-clamp-2 text-pretty text-muted-foreground text-sm leading-relaxed",
							large && "max-w-lg sm:mt-4 sm:line-clamp-3 sm:text-base",
						)}
					>
						{description}
					</p>
				</div>

				<div className="flex items-center gap-2 px-3 pt-2 pb-1.5 text-sm">
					{authorImage ? (
						<Image
							src={authorImage}
							alt=""
							width={24}
							height={24}
							className="size-6 rounded-full border object-cover"
							unoptimized
						/>
					) : null}
					<span className="truncate font-semibold tracking-tight">
						{author}
					</span>
					<span className="ml-auto shrink-0 text-muted-foreground tabular-nums">
						{readMinutes(post)} min read
					</span>
					<CardArrow />
				</div>
			</Link>
		</li>
	);
}

/**
 * Mirrors the component grid above it: the large card sits on the right, the
 * two smaller ones stack on the left.
 */
export function LatestGuides({
	posts,
	total,
}: {
	posts: BlogPost[];
	total: number;
}) {
	const [latest, ...rest] = posts.slice(0, 3);
	if (!latest) return null;

	return (
		<section
			aria-labelledby="latest-guides-heading"
			className="site-container pt-24 md:pt-32"
		>
			<header className="flex flex-col items-center gap-3 text-center">
				<h2
					id="latest-guides-heading"
					className="max-w-2xl text-balance font-bold text-2xl tracking-tight sm:text-3xl md:text-4xl"
				>
					Latest guides
				</h2>
				<p className="max-w-lg text-balance font-medium text-muted-foreground text-sm sm:text-base">
					Write-ups on React animation and shadcn/ui patterns, with the code.
				</p>
			</header>

			<ol className="mt-12 grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3">
				<GuideCard
					post={latest}
					large
					className="sm:col-span-2 lg:col-start-2 lg:row-span-2 lg:row-start-1"
				/>
				{rest.map((post) => (
					<GuideCard key={post.slug} post={post} />
				))}
			</ol>

			<Link
				href="/blog"
				className={cn(
					SHELL,
					"mt-4 flex items-center justify-between gap-4 px-5 py-4",
				)}
			>
				<span className="font-semibold tracking-tight">
					View all {total} guides
				</span>
				<CardArrow />
			</Link>
		</section>
	);
}
