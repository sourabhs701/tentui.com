"use client";

import { HighlightInk } from "@/registry/components/highlight-ink/highlight-ink";

function HighlightInkPreview() {
	return (
		<div className="flex w-full max-w-md flex-col items-center gap-4 px-6 text-center">
			<p className="font-medium text-muted-foreground text-xs uppercase tracking-[0.14em]">
				Release notes
			</p>
			<p className="text-balance font-semibold text-3xl text-foreground leading-[1.2] tracking-[-0.025em] sm:text-4xl">
				Ship faster with{" "}
				<HighlightInk repeat delay={200}>
					components that move
				</HighlightInk>{" "}
				the way people expect.
			</p>
		</div>
	);
}

export default HighlightInkPreview;
