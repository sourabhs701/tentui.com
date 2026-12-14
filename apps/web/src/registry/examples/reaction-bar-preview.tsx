"use client";

import { useState } from "react";

import { ReactionBar } from "@/registry/components/reaction-bar/reaction-bar";

const REACTIONS = [
	{ emoji: "🔥", count: 4 },
	{ emoji: "👍", count: 2 },
];

function ReactionBarPreview() {
	const [value, setValue] = useState<string[]>(["🔥"]);

	return (
		<div className="flex w-full max-w-[20rem] flex-col gap-6 pt-14">
			<div className="flex items-end gap-2.5">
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
					>
						<p className="rounded-2xl rounded-bl-md bg-muted px-3.5 py-2.5 text-[13.5px] text-foreground leading-snug">
							The new onboarding flow is live. Activation is up 18% in the first
							hour.
						</p>
					</ReactionBar>
				</div>
			</div>
			<p className="text-center text-[11.5px] text-muted-foreground">
				Long-press the message, or focus it and press Enter.
			</p>
		</div>
	);
}

export default ReactionBarPreview;
