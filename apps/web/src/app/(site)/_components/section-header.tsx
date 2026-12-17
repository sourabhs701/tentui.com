import { ArrowRight } from "lucide-react";
import type { Route } from "next";
import { IntentLink as Link } from "@/components/intent-link";
import { cn } from "@/lib/utils";

/** Page column and vertical rhythm shared by every home page section. */
export const HOME_SECTION = "site-container mt-24 md:mt-32";

/** Card surface used across the home page: one hairline, one radius. */
export const HOME_CARD = "rounded-xl border bg-background";

export const HOME_FOCUS =
	"outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2 focus-visible:ring-offset-background";

export function SectionLink({
	href,
	children,
	className,
}: {
	href: Route;
	children: React.ReactNode;
	className?: string;
}) {
	return (
		<Link
			href={href}
			className={cn(
				"group/link inline-flex shrink-0 items-center gap-1 rounded-sm font-medium text-foreground text-sm",
				HOME_FOCUS,
				className,
			)}
		>
			<span className="underline decoration-border underline-offset-4 transition-colors duration-150 group-hover/link:decoration-foreground">
				{children}
			</span>
			<ArrowRight
				aria-hidden="true"
				className="size-3.5 text-muted-foreground transition-transform duration-150 ease-out-strong pointer-fine:group-hover/link:translate-x-0.5 motion-reduce:transition-none"
			/>
		</Link>
	);
}

export function SectionHeader({
	id,
	title,
	description,
	action,
}: {
	id: string;
	title: React.ReactNode;
	description?: React.ReactNode;
	action?: React.ReactNode;
}) {
	return (
		<header className="flex flex-wrap items-end justify-between gap-x-8 gap-y-4">
			<div className="min-w-0">
				<h2
					id={id}
					className="text-balance font-semibold text-2xl tracking-tight sm:text-[2rem] sm:leading-10"
				>
					{title}
				</h2>
				{description ? (
					<p className="mt-2 max-w-xl text-pretty text-base text-muted-foreground leading-relaxed">
						{description}
					</p>
				) : null}
			</div>
			{action}
		</header>
	);
}
