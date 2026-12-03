"use client";

import { useEffect, useRef } from "react";

import SparklineStatPreview from "@/registry/examples/sparkline-stat-preview";

/** Time in ms for the line to draw in and the fill and end dot to fade up. */
const DRAW_SETTLE_MS = 1300;

/**
 * Framed for the 480x360 component card capture.
 * The tile draws its line in when it mounts, from an IntersectionObserver
 * callback the stage can't see. A settle animation holds the stage's
 * readiness check until the line, fill, and end dot are done, so stills and
 * motion captures both open on the finished tile and loop cleanly.
 */
export function SparklineStatCapture() {
	const rootRef = useRef<HTMLDivElement>(null);

	useEffect(() => {
		rootRef.current?.animate([{ opacity: 1 }, { opacity: 1 }], {
			duration: DRAW_SETTLE_MS,
		});
	}, []);

	return (
		<div
			ref={rootRef}
			className="flex size-full items-center justify-center px-6"
		>
			<SparklineStatPreview />
		</div>
	);
}
