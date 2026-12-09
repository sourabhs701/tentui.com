"use client";

import { useRef, useState } from "react";

import { cn } from "@/lib/utils";
import {
	TextScramble,
	type TextScrambleHandle,
} from "@/registry/components/text-scramble/text-scramble";

const PHRASES = [
	"Precision in motion",
	"Crafted in detail",
	"Built for clarity",
] as const;

function TextScramblePreview() {
	const [index, setIndex] = useState(0);
	const scrambleRef = useRef<TextScrambleHandle>(null);

	return (
		<div className="flex w-full flex-col items-center gap-4 px-4 text-center">
			<button
				type="button"
				onClick={() => setIndex((current) => (current + 1) % PHRASES.length)}
				onPointerEnter={(event) => {
					if (event.pointerType !== "touch") {
						scrambleRef.current?.replay();
					}
				}}
				className="min-h-11 max-w-full cursor-pointer rounded-md px-2 py-1.5 outline-none [-webkit-tap-highlight-color:transparent] focus-visible:ring-3 focus-visible:ring-ring/50 focus-visible:ring-offset-4 focus-visible:ring-offset-background"
				aria-label="Cycle scrambled headline"
			>
				<TextScramble
					ref={scrambleRef}
					as="span"
					size="xl"
					trigger="view"
					className="mx-auto w-fit max-w-full text-balance text-foreground"
				>
					{PHRASES[index]!}
				</TextScramble>
			</button>

			<div className="flex flex-col items-center gap-2">
				<div
					role="group"
					aria-label="Select headline"
					className="flex items-center gap-1"
				>
					{PHRASES.map((phrase, itemIndex) => {
						const active = itemIndex === index;
						return (
							<button
								key={phrase}
								type="button"
								aria-label={`Show "${phrase}"`}
								aria-pressed={active}
								onClick={() => {
									if (active) {
										scrambleRef.current?.replay();
									} else {
										setIndex(itemIndex);
									}
								}}
								className="group flex h-6 cursor-pointer items-center justify-center rounded-full px-1 outline-none [-webkit-tap-highlight-color:transparent] focus-visible:ring-2 focus-visible:ring-ring/50"
							>
								<span
									className={cn(
										"block h-1 rounded-full transition-[width,background-color] duration-200 ease-out motion-reduce:transition-none",
										active
											? "w-5 bg-foreground/75"
											: "w-1.5 bg-foreground/20 group-hover:bg-foreground/40",
									)}
								/>
							</button>
						);
					})}
				</div>

				<p className="text-muted-foreground/80 text-xs">
					<span className="pointer-coarse:hidden">
						Hover to scramble &middot; Click to cycle
					</span>
					<span className="pointer-coarse:inline hidden">
						Tap to scramble &middot; Cycle phrases
					</span>
				</p>
			</div>
		</div>
	);
}

export default TextScramblePreview;
