import type { Route } from "next";
import { IntentLink as Link } from "@/components/intent-link";
import { TentUiMark } from "@/components/tentui-mark";
import { blockCategories } from "@/config/registry";
import { SOURCE_CODE_GITHUB_URL, X_PROFILE_URL } from "@/config/site";
import { getBlogPosts } from "@/lib/documents";
import { cn } from "@/lib/utils";
import { components } from "@/registry/components/_registry";

type FooterLink = {
	label: string;
	href: string;
	external?: boolean;
};

const componentLinks: FooterLink[] = [
	{ label: "All components", href: "/components" },
	...components.slice(0, 10).map((component) => ({
		label: component.title ?? component.name,
		href: `/components/${component.name}`,
	})),
];

const blockCategoryLinks: FooterLink[] = [
	{ label: "All blocks", href: "/blocks" },
	...blockCategories.map((category) => ({
		label: category.title,
		href: `/blocks/${category.name}`,
	})),
];

const blogLinks: FooterLink[] = [
	{ label: "All posts", href: "/blog" },
	...getBlogPosts()
		.slice(0, 3)
		.map((post) => ({
			label: post.metadata.title,
			href: `/blog/${post.slug}`,
		})),
];

const legalLinks: FooterLink[] = [
	{ label: "License", href: "/license" },
	{ label: "Terms of Service", href: "/terms" },
	{ label: "Privacy", href: "/privacy" },
	{ label: "Copyright", href: "/copyright" },
];

/** Other things by the maker. Plain followed links, so each site lifts the others. */
const makerLinks: FooterLink[] = [
	{
		label: "Hire srb.codes",
		href: "https://work.srb.codes/?ref=tentui.com",
		external: true,
	},
	{
		label: "Landing page design services",
		href: "https://work.srb.codes/services/landing-page-design?ref=tentui.com",
		external: true,
	},
	{
		label: "Hire a Next.js developer",
		href: "https://work.srb.codes/hire/nextjs-developer?ref=tentui.com",
		external: true,
	},
	{
		label: "iloveimg.cv image tools",
		href: "https://iloveimg.cv/?ref=tentui.com",
		external: true,
	},
	{
		label: "tkit.ai AI support",
		href: "https://tkit.ai/?ref=tentui.com",
		external: true,
	},
];

const projectLinks: FooterLink[] = [
	{ label: "Docs", href: "/docs" },
	{ label: "Changelog", href: "/changelog" },
	{ label: "Sponsor", href: "/sponsor" },
	{ label: "llms.txt", href: "/llms.txt" },
	{ label: "RSS", href: "/rss" },
	{ label: "Blog RSS", href: "/blog/rss" },
	{ label: "GitHub", href: SOURCE_CODE_GITHUB_URL, external: true },
	{ label: "X", href: X_PROFILE_URL, external: true },
];

const columns: { title: string; links: FooterLink[] }[] = [
	{ title: "Components", links: componentLinks },
	{ title: "Blocks", links: blockCategoryLinks },
	{ title: "Blog", links: blogLinks },
	{ title: "Project", links: projectLinks },
	{ title: "More by srb", links: makerLinks },
];

const LINK =
	"rounded-sm text-muted-foreground outline-none transition-colors duration-150 hover:text-foreground focus-visible:text-foreground focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2 focus-visible:ring-offset-background";

function FooterLinkItem({ link }: { link: FooterLink }) {
	if (link.external) {
		return (
			<a href={link.href} target="_blank" rel="noopener" className={LINK}>
				{link.label}
			</a>
		);
	}
	return (
		<Link href={link.href as Route} className={LINK}>
			{link.label}
		</Link>
	);
}

function Footer() {
	return (
		<footer className="border-t">
			<div className="site-container py-12 md:py-16">
				<div className="grid grid-cols-2 gap-x-6 gap-y-10 text-sm sm:grid-cols-3 lg:grid-cols-[1.4fr_repeat(5,1fr)]">
					<div className="col-span-2 sm:col-span-3 lg:col-span-1">
						<Link
							href="/"
							aria-label="TentUI home"
							className="inline-flex items-center gap-2 rounded-md outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2 focus-visible:ring-offset-background"
						>
							<TentUiMark className="h-5 w-auto text-primary" />
							<span className="font-semibold text-[15px] tracking-tight">
								TentUI
							</span>
						</Link>
						<p className="mt-3 max-w-[26ch] text-muted-foreground leading-relaxed">
							Animated components for shadcn/ui. Free and{" "}
							<span className="whitespace-nowrap">source-available</span>.
						</p>
					</div>

					{columns.map((column) => (
						<nav key={column.title} aria-label={column.title}>
							<h3 className="font-medium text-foreground">{column.title}</h3>
							<ul className="mt-3 flex flex-col gap-2">
								{column.links.map((link) => (
									<li key={link.label}>
										<FooterLinkItem link={link} />
									</li>
								))}
							</ul>
						</nav>
					))}
				</div>

				<div className="mt-12 flex flex-col gap-3 border-t pt-6 text-muted-foreground text-sm sm:flex-row sm:items-center sm:justify-between">
					<p>
						&copy; 2026 TentUI. Made by{" "}
						<a
							href="https://srb.codes/?ref=tentui.com"
							target="_blank"
							rel="noopener"
							className={cn(LINK, "text-foreground")}
						>
							Sourabh Soni
						</a>
						.
					</p>
					<ul className="flex flex-wrap gap-x-5 gap-y-2">
						{legalLinks.map((link) => (
							<li key={link.label}>
								<FooterLinkItem link={link} />
							</li>
						))}
					</ul>
				</div>
			</div>
		</footer>
	);
}

export default Footer;
