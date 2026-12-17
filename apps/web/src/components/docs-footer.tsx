import type { Route } from "next";
import { IntentLink as Link } from "@/components/intent-link";
import { SOURCE_CODE_GITHUB_URL, X_PROFILE_URL } from "@/config/site";

const LINK =
	"rounded-sm outline-none transition-colors duration-150 hover:text-foreground focus-visible:text-foreground focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2 focus-visible:ring-offset-background";

const INTERNAL_LINKS = [
	{ label: "Blog", href: "/blog" },
	{ label: "Changelog", href: "/changelog" },
	{ label: "Sponsor", href: "/sponsor" },
	{ label: "llms.txt", href: "/llms.txt" },
	{ label: "RSS", href: "/rss" },
] as const;

const EXTERNAL_LINKS = [
	{ label: "GitHub", href: SOURCE_CODE_GITHUB_URL },
	{ label: "X", href: X_PROFILE_URL },
] as const;

export function DocsFooter() {
	return (
		<footer className="mt-16 border-t">
			<div className="container mx-auto flex min-h-14 flex-wrap items-center justify-between gap-x-6 gap-y-2 px-4 py-4 text-muted-foreground text-sm lg:px-2">
				<p>&copy; 2026 TentUI</p>
				<ul className="flex flex-wrap items-center gap-x-5 gap-y-2">
					{INTERNAL_LINKS.map((link) => (
						<li key={link.href}>
							<Link href={link.href as Route} className={LINK}>
								{link.label}
							</Link>
						</li>
					))}
					{EXTERNAL_LINKS.map((link) => (
						<li key={link.href}>
							<a
								href={link.href}
								target="_blank"
								rel="noopener noreferrer"
								className={LINK}
							>
								{link.label}
							</a>
						</li>
					))}
				</ul>
			</div>
		</footer>
	);
}
