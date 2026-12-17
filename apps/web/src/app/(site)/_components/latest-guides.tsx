import type { Route } from "next";
import Image from "next/image";
import { IntentLink as Link } from "@/components/intent-link";
import type { BlogPost } from "@/lib/documents";
import { cn } from "@/lib/utils";
import {
	HOME_CARD,
	HOME_FOCUS,
	HOME_SECTION,
	SectionHeader,
	SectionLink,
} from "./section-header";

const INTRO =
	"Write-ups on React animation and shadcn/ui patterns, with the code.";

function postHref(post: BlogPost) {
	return `/blog/${post.slug}` as Route;
}

function readMinutes(post: BlogPost) {
	const words = post.content.trim().split(/\s+/).length;
	return Math.max(1, Math.round(words / 220));
}

function Byline({ post }: { post: BlogPost }) {
	return (
		<span className="flex items-center gap-2 text-muted-foreground text-sm">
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
		<section aria-labelledby="latest-guides-heading" className={HOME_SECTION}>
			<SectionHeader
				id="latest-guides-heading"
				title="Latest guides"
				description={INTRO}
				action={<SectionLink href="/blog">All guides</SectionLink>}
			/>

			<ol className={cn(HOME_CARD, "mt-8 grid overflow-hidden md:grid-cols-3")}>
				{shown.map((post) => (
					<li
						key={post.slug}
						className="border-b last:border-b-0 md:border-r md:border-b-0 md:last:border-r-0"
					>
						<Link
							href={postHref(post)}
							className={cn(
								"flex h-full flex-col gap-8 p-6 transition-colors duration-150 hover:bg-muted/50",
								HOME_FOCUS,
								"focus-visible:ring-inset focus-visible:ring-offset-0",
							)}
						>
							<span className="flex-1">
								<span className="block text-pretty font-semibold text-lg leading-snug tracking-tight">
									{post.metadata.title}
								</span>
								<span className="mt-2 line-clamp-3 block text-pretty text-muted-foreground text-sm leading-relaxed">
									{post.metadata.description}
								</span>
							</span>
							<Byline post={post} />
						</Link>
					</li>
				))}
			</ol>
		</section>
	);
}
