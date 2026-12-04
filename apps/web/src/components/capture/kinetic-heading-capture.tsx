"use client";

import { RotateCwIcon } from "lucide-react";
import { useEffect, useState } from "react";

import KineticHeadingPreview from "@/registry/examples/kinetic-heading-preview";

/** Per-word rise progress for the still: settled words, then two mid-flight. */
const STILL_LINES = [
	[
		{ word: "Build", y: 0, opacity: 1 },
		{ word: "interfaces", y: 0, opacity: 1 },
	],
	[
		{ word: "that", y: 0, opacity: 1 },
		{ word: "feel", y: 16, opacity: 0.92 },
		{ word: "alive", y: 54, opacity: 0.5 },
	],
] as const;

/**
 * Capture scene for the 480x360 component card.
 *
 * The still freezes the preview headline mid-reveal, with the first line
 * settled and "feel alive" still rising out of their masks, so the motion
 * reads without playing. Motion captures (`?motion`) render the live preview,
 * and the scripted cursor replays it, including once mid-reveal.
 */
export function KineticHeadingCapture() {
	const [motion, setMotion] = useState<boolean | null>(null);

	useEffect(() => {
		setMotion(new URLSearchParams(window.location.search).has("motion"));
	}, []);

	if (motion === null) return null;
	if (motion) return <KineticHeadingPreview />;

	return (
		<div
			aria-hidden="true"
			className="flex w-full max-w-md flex-col items-center gap-6 px-4 text-center"
		>
			<p className="text-balance font-semibold text-4xl text-foreground leading-[1.06] tracking-[-0.035em] sm:text-5xl">
				{STILL_LINES.map((line, lineIndex) => (
					<span key={line[0].word}>
						{lineIndex > 0 ? <br /> : null}
						{line.map((unit, unitIndex) => (
							<span key={unit.word}>
								{unitIndex > 0 ? " " : null}
								<span className="-my-[0.12em] inline-block overflow-hidden whitespace-nowrap py-[0.12em] align-top">
									<span
										className="inline-block"
										style={{
											opacity: unit.opacity,
											transform: `translateY(${unit.y}%)`,
										}}
									>
										{unit.word}
									</span>
								</span>
							</span>
						))}
					</span>
				))}
			</p>
			<span className="inline-flex h-8 items-center gap-1.5 rounded-full border border-border/80 bg-background px-3 font-medium text-muted-foreground text-xs">
				<RotateCwIcon className="size-3" />
				Replay
			</span>
		</div>
	);
}
