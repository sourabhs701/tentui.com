import { ArrowUpRight } from "lucide-react";
import type { Metadata, Route } from "next";
import Link from "next/link";
import { buttonVariants } from "@/components/ui/button";
import { components } from "@/lib/components";
import { type BlogPost, getBlogPosts } from "@/lib/documents";
import { faqPageJsonLd } from "@/lib/faq";
import { absoluteUrl, JsonLdScript, libraryJsonLd } from "@/lib/json-ld";
import { cn } from "@/lib/utils";
import blocks from "@/registry/__blocks__.json";
import { ComponentsShowcase } from "./_components/components-showcase";
import { Hero } from "./_components/hero";
import LandingFaq from "./_components/landing-faq";
import { getLandingFaqItems } from "./_components/landing-faq-items";
import { LandingQuickstart } from "./_components/landing-quickstart";
import { LandingTestimonials } from "./_components/landing-testimonials";

export const metadata: Metadata = {
	title: "Animated React Components and Blocks for shadcn/ui",
	description:
		"Free, source-available animated React components and landing-page blocks for shadcn/ui and Tailwind CSS. Install them with the shadcn CLI and own the source.",
	alternates: { canonical: "/" },
};

const counts = { componentCount: components.length, blockCount: blocks.length };
const faqItems = getLandingFaqItems(counts);
const guideDateFormatter = new Intl.DateTimeFormat("en-US", {
	year: "numeric",
	month: "short",
	day: "2-digit",
	timeZone: "UTC",
});

function LatestGuides({ posts }: { posts: BlogPost[] }) {
	if (posts.length === 0) return null;

	return (
		<section
			aria-labelledby="latest-guides-heading"
			className="mx-auto w-full max-w-6xl px-1 py-20 md:py-24"
		>
			<div className="flex flex-col items-start justify-between gap-4 sm:flex-row sm:items-end">
				<header className="flex flex-col gap-2">
					<h2
						id="latest-guides-heading"
						className="text-balance font-bold text-2xl tracking-tight sm:text-3xl md:text-4xl"
					>
						Latest guides
					</h2>
					<p className="max-w-xl text-pretty font-medium text-muted-foreground text-sm sm:text-base">
						Practical engineering notes on React animation, shadcn/ui patterns,
						and interaction polish.
					</p>
				</header>

				<Link
					href="/blog"
					className={cn(
						buttonVariants({ variant: "outline", size: "sm" }),
						"gap-1.5 rounded-xl px-3.5",
					)}
				>
					All guides
					<ArrowUpRight aria-hidden="true" className="size-4" />
				</Link>
			</div>

			<ul className="mt-10 grid grid-cols-1 gap-4 md:grid-cols-3">
				{posts.map((post) => (
					<li key={post.slug} className="flex">
						<Link
							href={`/blog/${post.slug}` as Route}
							className="group flex w-full rounded-[21px] border bg-muted p-0.5 transition-colors hover:bg-accent focus-visible:outline-2 focus-visible:outline-ring focus-visible:outline-offset-2"
						>
							<article className="flex h-full w-full flex-col justify-between gap-6 rounded-[19px] border bg-background p-5">
								<div>
									<div className="flex items-center justify-between gap-2 font-mono text-[11px] text-muted-foreground tracking-tight">
										<span>{post.metadata.category}</span>
										<time dateTime={post.metadata.createdAt}>
											{guideDateFormatter.format(
												new Date(post.metadata.createdAt),
											)}
										</time>
									</div>
									<h3 className="mt-3 text-pretty font-semibold text-base leading-snug tracking-tight transition-colors group-hover:text-primary">
										{post.metadata.title}
									</h3>
									<p className="mt-2 line-clamp-3 text-pretty text-muted-foreground text-sm leading-relaxed">
										{post.metadata.description}
									</p>
								</div>

								<span className="inline-flex items-center gap-1 font-medium text-primary text-sm">
									Read guide
									<ArrowUpRight
										aria-hidden="true"
										className="size-4 transition-transform group-hover:translate-x-0.5 group-hover:-translate-y-0.5 motion-reduce:transition-none"
									/>
								</span>
							</article>
						</Link>
					</li>
				))}
			</ul>
		</section>
	);
}

export default function Home() {
	const latestGuides = getBlogPosts().slice(0, 3);

	return (
		<div className="relative isolate min-h-svh overflow-hidden bg-background text-foreground">
			<JsonLdScript data={libraryJsonLd()} />
			<JsonLdScript
				data={faqPageJsonLd(
					faqItems.map(({ question, answer }) => ({ question, answer })),
					absoluteUrl("/"),
				)}
			/>
			<Hero blockCount={counts.blockCount} />
			<ComponentsShowcase />
			<LandingQuickstart {...counts} />
			<LatestGuides posts={latestGuides} />
			<LandingTestimonials />
			<LandingFaq items={faqItems} />
			<div className="py-1.5" />
		</div>
	);
}
