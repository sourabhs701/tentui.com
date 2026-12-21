"use client";

import { cn } from "@tentui.com/ui/lib/utils";
import type { Route } from "next";
import { usePathname } from "next/navigation";
import { IntentLink as Link } from "@/components/intent-link";

export type SiteNavItem = {
	title: string;
	href: Route;
};

export function SiteNavigation({
	items,
	className,
}: {
	items: readonly SiteNavItem[];
	className?: string;
}) {
	const pathname = usePathname();

	return (
		<nav aria-label="Main" className={cn("flex items-center gap-5", className)}>
			{items.map(({ title, href }) => {
				const isActive =
					pathname === href ||
					(href !== "/" && pathname.startsWith(`${href}/`));

				return (
					<Link
						key={href}
						href={href}
						aria-current={isActive ? "page" : undefined}
						className="rounded-sm text-muted-foreground text-sm outline-none transition-colors duration-150 hover:text-foreground focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-4 focus-visible:ring-offset-background aria-[current=page]:font-medium aria-[current=page]:text-foreground"
					>
						{title}
					</Link>
				);
			})}
		</nav>
	);
}
