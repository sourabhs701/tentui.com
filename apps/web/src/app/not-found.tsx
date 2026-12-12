import type { Route } from "next";
import { IntentLink as Link } from "@/components/intent-link";
import NotFound01 from "@/registry/blocks/404-01/404-01";

const RECOVERY_LINKS = [
	{ href: "/components" as Route, label: "Components" },
	{ href: "/blocks" as Route, label: "Blocks" },
	{ href: "/blog" as Route, label: "Blog" },
	{ href: "/docs" as Route, label: "Docs" },
] as const;

export default function NotFound() {
	return (
		<div className="flex min-h-svh flex-col bg-background text-foreground [&>section]:min-h-0 [&>section]:flex-1">
			<NotFound01 />
			<nav
				aria-label="Explore TentUI"
				className="border-border/60 border-t border-dashed px-4 py-5"
			>
				<div className="mx-auto flex max-w-xl flex-wrap items-center justify-center gap-x-6 gap-y-2 text-sm">
					<span className="font-mono text-muted-foreground text-xs uppercase tracking-[0.12em]">
						Or explore
					</span>
					{RECOVERY_LINKS.map((item) => (
						<Link
							key={item.href}
							href={item.href}
							className="text-muted-foreground underline-offset-4 transition-colors hover:text-foreground hover:underline focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring/50"
						>
							{item.label}
						</Link>
					))}
				</div>
			</nav>
		</div>
	);
}
