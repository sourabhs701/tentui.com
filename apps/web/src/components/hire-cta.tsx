import { ArrowUpRightIcon } from "lucide-react";

import { cn } from "@/lib/utils";

/** The maker's service pages. Own product, so links are followed (no `rel="sponsored"`). */
export const HIRE_LINKS = {
	landingPage:
		"https://work.srb.codes/services/landing-page-design?ref=tentui.com",
	nextjs: "https://work.srb.codes/hire/nextjs-developer?ref=tentui.com",
	shadcn: "https://work.srb.codes/hire/shadcn-ui-developer?ref=tentui.com",
	framerMotion:
		"https://work.srb.codes/hire/framer-motion-developer?ref=tentui.com",
} as const;

export type HireLink = { href: string; label: string };

/** Pick the service page that best matches a blog post, by its slug. */
export function hireLinkForPost(slug: string): HireLink {
	if (/landing|hero|pricing|faq|footer/.test(slug)) {
		return {
			href: HIRE_LINKS.landingPage,
			label: "landing page design and development",
		};
	}
	if (/animat|motion/.test(slug)) {
		return {
			href: HIRE_LINKS.framerMotion,
			label: "hire a Framer Motion developer",
		};
	}
	if (/shadcn/.test(slug)) {
		return { href: HIRE_LINKS.shadcn, label: "hire a shadcn/ui developer" };
	}
	return { href: HIRE_LINKS.nextjs, label: "hire a Next.js developer" };
}

/**
 * Pick the service page for a component page: Framer Motion for animated
 * components (they depend on `motion` or are named `animated-*`), shadcn/ui
 * otherwise.
 */
export function hireLinkForComponent(
	slug: string,
	dependencies: readonly string[] = [],
): HireLink {
	if (slug.startsWith("animated-") || dependencies.includes("motion")) {
		return {
			href: HIRE_LINKS.framerMotion,
			label: "hire a Framer Motion developer",
		};
	}
	return { href: HIRE_LINKS.shadcn, label: "hire a shadcn/ui developer" };
}

type HireCtaProps = {
	/** Lead-in sentence, phrased for the page it sits on. */
	lead: string;
	/** Descriptive link text, which doubles as the anchor text search engines read. */
	label: string;
	href?: string;
	className?: string;
};

/**
 * One quiet line pointing readers who would rather not build it themselves to
 * the maker's fixed-price services. Keep it to one per page.
 */
export function HireCta({
	lead,
	label,
	href = HIRE_LINKS.landingPage,
	className,
}: HireCtaProps) {
	return (
		<p
			className={cn(
				"text-pretty text-muted-foreground text-sm leading-relaxed",
				className,
			)}
		>
			{lead}{" "}
			<a
				href={href}
				target="_blank"
				rel="noopener"
				className="inline-flex items-center gap-0.5 font-medium text-foreground underline underline-offset-4 transition-colors hover:text-primary"
			>
				{label}
				<ArrowUpRightIcon aria-hidden="true" className="size-3.5" />
			</a>
		</p>
	);
}
