"use client";

import { useEffect, useState } from "react";
import { Button } from "@/components/ui/button";
import { cn } from "@/lib/utils";

const NAV_LINKS = [
	{ label: "Docs", href: "#docs" },
	{ label: "Tools", href: "#tools" },
	{ label: "Pricing", href: "#pricing" },
	{ label: "Changelog", href: "#changelog" },
];

export type SiteHeaderProps = {
	ctaHref?: string;
	signInHref?: string;
	className?: string;
};

export function SiteHeader({
	ctaHref = "#",
	signInHref = "#",
	className,
}: SiteHeaderProps = {}) {
	const [scrolled, setScrolled] = useState(false);

	useEffect(() => {
		const onScroll = () => setScrolled(window.scrollY > 16);
		onScroll();
		window.addEventListener("scroll", onScroll, { passive: true });
		return () => window.removeEventListener("scroll", onScroll);
	}, []);

	return (
		<header
			className={cn(
				"sticky top-0 z-50 border-b transition-[background-color,border-color] duration-200 ease-out motion-reduce:transition-none",
				scrolled
					? "border-border bg-background/80 backdrop-blur-md"
					: "border-transparent bg-transparent",
				className,
			)}
		>
			<nav
				aria-label="Main"
				className="mx-auto flex h-14 max-w-6xl items-center justify-between gap-6 px-4 sm:px-6"
			>
				<div className="flex items-center gap-8">
					<a
						aria-label="Relay home"
						className="flex items-center gap-2 rounded-md font-semibold text-[15px] tracking-tight outline-none focus-visible:ring-3 focus-visible:ring-ring/50"
						href="/"
					>
						<span
							aria-hidden="true"
							className="relative grid size-5 place-items-center rounded-full border border-foreground/80"
						>
							<span className="size-1.5 rounded-full bg-orange-500" />
						</span>
						relay
					</a>
					<ul className="hidden items-center gap-6 md:flex">
						{NAV_LINKS.map((link) => (
							<li key={link.label}>
								<a
									className="rounded-sm text-muted-foreground text-sm outline-none transition-colors hover:text-foreground focus-visible:ring-3 focus-visible:ring-ring/50"
									href={link.href}
								>
									{link.label}
								</a>
							</li>
						))}
					</ul>
				</div>

				<div className="flex items-center gap-1.5">
					<Button
						className="hidden sm:inline-flex"
						nativeButton={false}
						render={<a href={signInHref} />}
						size="sm"
						variant="ghost"
					>
						Sign in
					</Button>
					<Button nativeButton={false} render={<a href={ctaHref} />} size="sm">
						Get started
					</Button>
				</div>
			</nav>
		</header>
	);
}

export default SiteHeader;
