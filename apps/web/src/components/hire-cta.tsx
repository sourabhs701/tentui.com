import { ArrowUpRightIcon } from "lucide-react";

import { cn } from "@/lib/utils";

/** The maker's service pages. Own product, so links are followed (no `rel="sponsored"`). */
export const HIRE_LINKS = {
	landingPage:
		"https://work.srb.codes/services/landing-page-design?ref=tentui.com",
	nextjs: "https://work.srb.codes/hire/nextjs-developer?ref=tentui.com",
} as const;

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
