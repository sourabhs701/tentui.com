"use client";

import { useEffect, useRef, useState } from "react";

import { HighlightInk } from "@/registry/components/highlight-ink/highlight-ink";

/** Time in ms to let both ink springs land before the still is snapped. */
const SETTLE_MS = 1800;

/**
 * Framed for the 480x360 component card capture.
 *
 * The still shows the headline with both phrases fully inked, so the uneven
 * marker band and its per-line segments read at card size. Motion captures
 * (`?motion`) start with both phrases bare on `trigger="hover"`, so the
 * scripted cursor can ink one, hand off to the other, leave mid-stroke to show
 * the reversal, and end bare again for a clean loop.
 */
export function HighlightInkCapture() {
	const rootRef = useRef<HTMLDivElement>(null);
	const [motion, setMotion] = useState<boolean | null>(null);

	useEffect(() => {
		const isMotion = new URLSearchParams(window.location.search).has("motion");
		setMotion(isMotion);
		if (!isMotion) {
			// The stage waits on finite WAAPI animations before it is marked ready.
			rootRef.current?.animate([{ opacity: 1 }, { opacity: 1 }], {
				duration: SETTLE_MS,
			});
		}
	}, []);

	return (
		<div
			ref={rootRef}
			className="flex size-full flex-col items-center justify-center gap-4 px-10 text-center"
		>
			{motion !== null ? (
				<>
					<p className="font-medium text-muted-foreground text-xs uppercase tracking-[0.14em]">
						Release notes
					</p>
					<p className="text-balance font-semibold text-[2.15rem] text-foreground leading-[1.2] tracking-[-0.025em]">
						Ship faster with{" "}
						<HighlightInk
							data-capture-target="first"
							trigger={motion ? "hover" : "manual"}
							active
							delay={motion ? 0 : 350}
						>
							components that move
						</HighlightInk>{" "}
						the way{" "}
						<HighlightInk
							data-capture-target="second"
							trigger={motion ? "hover" : "manual"}
							active
							color="var(--color-pink-300)"
							delay={motion ? 0 : 650}
						>
							people expect
						</HighlightInk>
						.
					</p>
				</>
			) : null}
		</div>
	);
}
