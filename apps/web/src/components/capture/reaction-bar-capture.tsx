"use client";

import { useState } from "react";

import { ReactionBar } from "@/registry/components/reaction-bar/reaction-bar";

/**
 * Deterministic 4:3 capture scene for the /components index card: Maya's
 * message with the bar open above it and two reactions stacked on its corner.
 * The video scenario picks a heart, which pops off the bar and lands on the
 * stack, then taps it again so it flies back and the clip loops cleanly.
 */
const REACTIONS = [
	{ emoji: "🔥", count: 4 },
	{ emoji: "👍", count: 2 },
];

export function ReactionBarCapture() {
	const [value, setValue] = useState<string[]>(["🔥"]);

	return (
		<div className="flex w-[21.5rem] items-end gap-2.5 pt-14 pr-6">
			<span
				aria-hidden
				className="flex size-8 shrink-0 select-none items-center justify-center rounded-full bg-sky-500/15 font-semibold text-[11px] text-sky-700 dark:bg-sky-400/20 dark:text-sky-200"
			>
				MO
			</span>
			<div className="flex min-w-0 flex-col">
				<ReactionBar
					align="start"
					label="Message from Maya Okafor"
					reactions={REACTIONS}
					value={value}
					onChange={setValue}
					defaultOpen
					haptics={false}
				>
					<p className="rounded-2xl rounded-bl-md bg-muted px-3.5 py-2.5 text-[13.5px] text-foreground leading-snug">
						The new onboarding flow is live. Activation is up 18% in the first
						hour.
					</p>
				</ReactionBar>
			</div>
		</div>
	);
}
