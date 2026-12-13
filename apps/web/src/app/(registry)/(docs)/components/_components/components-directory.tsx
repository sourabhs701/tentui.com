import { ArrowRightIcon } from "lucide-react";
import type { Route } from "next";
import { IntentLink as Link } from "@/components/intent-link";

import { getComponentCategoryById } from "@/lib/component-category-seo";
import type { ComponentGroup } from "./component-groups";

// Plain server-rendered links to every component docs page, grouped by
// interaction, so each page is reachable without running client code.
export function ComponentsDirectory({ groups }: { groups: ComponentGroup[] }) {
	return (
		<section
			aria-labelledby="browse-by-interaction"
			className="mb-12 border-line border-t px-2 pt-10"
		>
			<h2
				id="browse-by-interaction"
				className="text-balance font-medium text-2xl tracking-tight"
			>
				Browse components by interaction
			</h2>

			<div className="mt-8 grid gap-10 md:grid-cols-2 md:items-start">
				{balanceColumns(groups).map((column, index) => (
					<div key={index} className="flex flex-col gap-10">
						{column.map((group) => (
							<GroupSection key={group.id} group={group} />
						))}
					</div>
				))}
			</div>
		</section>
	);
}

// Each group goes into whichever column is currently shorter, so a short group
// no longer leaves a gap beside a long one. Headings count as a few rows.
function balanceColumns(groups: ComponentGroup[]) {
	const columns: [ComponentGroup[], ComponentGroup[]] = [[], []];
	const heights = [0, 0];
	for (const group of groups) {
		const target = heights[0] <= heights[1] ? 0 : 1;
		columns[target].push(group);
		heights[target] += group.components.length + 3;
	}
	return columns;
}

function GroupSection({ group }: { group: ComponentGroup }) {
	const categoryHref = getComponentCategoryById(group.id)
		? (`/components/category/${group.id}` as Route)
		: null;

	return (
		<section aria-labelledby={group.id}>
			<div className="flex items-baseline justify-between gap-3">
				<h3 id={group.id} className="font-medium text-lg">
					{categoryHref ? (
						<Link
							href={categoryHref}
							className="underline-offset-4 transition-colors hover:text-primary hover:underline focus-visible:outline-2 focus-visible:outline-ring focus-visible:outline-offset-2"
						>
							{group.title}
						</Link>
					) : (
						group.title
					)}
				</h3>
				{categoryHref ? (
					<Link
						href={categoryHref}
						aria-label={`View all ${group.title.toLowerCase()}`}
						className="inline-flex shrink-0 items-center gap-1 font-mono text-muted-foreground text-xs transition-colors hover:text-foreground focus-visible:outline-2 focus-visible:outline-ring focus-visible:outline-offset-2"
					>
						View all
						<ArrowRightIcon aria-hidden="true" className="size-3.5" />
					</Link>
				) : null}
			</div>
			<p className="mt-1 text-pretty text-muted-foreground text-sm">
				{group.description}
			</p>
			<ul className="mt-4 space-y-1">
				{group.components.map((component) => (
					<li key={component.name}>
						<Link
							href={`/components/${component.name}` as Route}
							className="-mx-2 block rounded-lg px-2 py-2 transition-colors hover:bg-muted focus-visible:outline-2 focus-visible:outline-ring focus-visible:outline-offset-2"
						>
							<span className="block font-medium text-foreground text-sm">
								{component.title ?? component.name}
							</span>
							{component.description ? (
								<span className="mt-0.5 line-clamp-2 block text-pretty text-muted-foreground text-sm">
									{component.description}
								</span>
							) : null}
						</Link>
					</li>
				))}
			</ul>
		</section>
	);
}
