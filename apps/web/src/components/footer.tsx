import { BookOpenIcon, FileTextIcon, HistoryIcon, RssIcon } from "lucide-react";
import type { Route } from "next";
import { IntentLink as Link } from "@/components/intent-link";
import { TentUiMark } from "@/components/tentui-mark";
import { blockCategories } from "@/config/registry";
import { SOURCE_CODE_GITHUB_URL, X_PROFILE_URL } from "@/config/site";
import { getBlogPosts } from "@/lib/documents";
import { cn } from "@/lib/utils";
import { components } from "@/registry/components/_registry";
import FooterBigLogo from "./footer-big-logo";
import FooterSection from "./footer-section";
import { GitHubIcon } from "./icons";
import Marker from "./marker";

type FooterLink = {
	label: string;
	href: string;
	external?: boolean;
	icon?: React.ReactElement;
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
		label: "Penwobble animated icons",
		href: "https://penwobble.com/?ref=tentui.com",
		external: true,
	},
	{
		label: "Free image and PDF tools",
		href: "https://tools.srb.codes/?ref=tentui.com",
		external: true,
	},
	{
		label: "tkit.ai AI support",
		href: "https://tkit.ai/?ref=tentui.com",
		external: true,
	},
];

const brandLinks: FooterLink[] = [
	{
		label: "Docs",
		href: "/docs",
		icon: <BookOpenIcon className="size-3" aria-hidden="true" />,
	},
	{
		label: "Sponsor",
		href: "/sponsor",
	},
	{
		label: "Changelog",
		href: "/changelog",
		icon: <HistoryIcon className="size-3" aria-hidden="true" />,
	},
	{
		label: "llms.txt",
		href: "/llms.txt",
		icon: <FileTextIcon className="size-3" aria-hidden="true" />,
	},
	{
		label: "GitHub",
		href: SOURCE_CODE_GITHUB_URL,
		external: true,
		icon: <GitHubIcon className="size-3" aria-hidden="true" />,
	},
	{
		label: "X (formerly Twitter)",
		href: X_PROFILE_URL,
		external: true,
	},
	{
		label: "RSS",
		href: "/rss",
		icon: <RssIcon className="size-3" aria-hidden="true" />,
	},
	{
		label: "Blog RSS",
		href: "/blog/rss",
		icon: <RssIcon className="size-3" aria-hidden="true" />,
	},
];

function ArrowUpRight() {
	return (
		<svg
			viewBox="0 0 12 12"
			fill="none"
			stroke="currentColor"
			strokeWidth="1.5"
			strokeLinecap="round"
			strokeLinejoin="round"
			className="inline-block size-2.5"
			aria-hidden="true"
		>
			<path d="M3.5 8.5L8.5 3.5M8.5 3.5H4.5M8.5 3.5V7.5" />
		</svg>
	);
}

function LinkList({ links }: { links: FooterLink[] }) {
	return (
		<ul className="mt-5 space-y-1.5 font-mono text-[12px] text-primary-foreground/65 tracking-tight">
			{links.map((l) => (
				<li key={l.label}>
					<Link
						href={l.href as Route}
						{...(l.external
							? { target: "_blank", rel: "noopener" }
							: undefined)}
						className="inline-flex items-center gap-1 transition-colors hover:text-primary-foreground"
					>
						{l.icon}
						{l.label}
						{l.external && <ArrowUpRight />}
					</Link>
				</li>
			))}
		</ul>
	);
}

function Footer() {
	return (
		<footer className="relative isolate w-full overflow-hidden text-primary-foreground">
			<div aria-hidden="true" className="absolute inset-0 -z-20 bg-primary" />
			<FooterSection
				line={false}
				borderClassName="border-primary-foreground/15"
			>
				<Grain opacity={0.1} />
				<div className="flex flex-col divide-y divide-dashed divide-primary-foreground/15 md:flex-row md:divide-x md:divide-y-0">
					<div className="px-4 py-7 md:flex-1">
						<div className="flex items-center gap-2">
							<TentUiMark className="h-5 w-auto text-white" />
							<span className="font-mono text-[12px] text-white tracking-tight">
								TentUI
							</span>
							<span className="text-primary-foreground/35">&middot;</span>
							<span className="font-mono text-[12px] text-primary-foreground/65 tracking-tight">
								&copy; 2026
							</span>
						</div>
						<LinkList links={brandLinks} />
					</div>

					<div className="relative px-4 py-7 md:flex-1">
						<Marker position="top-left" />
						<h3 className="font-mono text-[12px] tracking-tight">Components</h3>
						<LinkList links={componentLinks} />
					</div>

					<div className="relative px-4 py-7 md:flex-1">
						<Marker position="top-left" />
						<h3 className="font-mono text-[12px] tracking-tight">
							Shadcn Compatible Blocks
						</h3>
						<LinkList links={blockCategoryLinks} />
					</div>

					<div className="relative px-4 py-7 md:flex-1">
						<Marker position="top-left" />
						<h3 className="font-mono text-[12px] tracking-tight">Blog</h3>
						<LinkList links={blogLinks} />
					</div>

					<div className="relative px-4 py-7 md:flex-1">
						<Marker position="top-left" />
						<h3 className="font-mono text-[12px] tracking-tight">Legal</h3>
						<LinkList links={legalLinks} />
					</div>

					<div className="relative px-4 py-7 md:flex-1">
						<Marker position="top-left" />
						<h3 className="font-mono text-[12px] tracking-tight">
							More by srb
						</h3>
						<LinkList links={makerLinks} />
					</div>
				</div>
				<FooterBigLogo />
			</FooterSection>
		</footer>
	);
}

export default Footer;

type GrainProps = {
	opacity?: number;
	className?: string;
};

const Grain = ({ opacity, className }: GrainProps) => {
	return (
		<div
			aria-hidden="true"
			className={cn(
				"film-grain pointer-events-none absolute inset-0 -z-10",
				opacity === undefined && "opacity-[0.07] dark:opacity-[0.02]",
				className,
			)}
			style={opacity === undefined ? undefined : { opacity }}
		/>
	);
};
