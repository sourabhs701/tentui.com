"use client";

import { useEffect, useRef, useState } from "react";

import { DustDelete } from "@/registry/components/dust-delete/dust-delete";
import { FileRow, files } from "@/registry/examples/dust-delete-preview";

const onRoute =
	typeof window !== "undefined" &&
	window.location.pathname.startsWith("/capture/dust-delete/");

// The still exporter emulates reduced motion, which swaps the dust for a plain
// fade. Only this route reports no preference, so the card shows the dust.
if (onRoute) {
	const matchMedia = window.matchMedia.bind(window);
	window.matchMedia = (query: string) =>
		matchMedia(query.includes("prefers-reduced-motion") ? "not all" : query);
}

/** The still freezes once the front has eaten this share of the row. */
const STILL_FRONT = 0.38;

/** Front position of the dissolve mask, in px from the row's left edge. */
const maskFront = (element: HTMLElement | null) => {
	const match = /transparent (-?[\d.]+)px/.exec(
		element?.style.getPropertyValue("mask-image") ?? "",
	);
	return match ? Number(match[1]) : Number.NEGATIVE_INFINITY;
};

/**
 * Deterministic 4:3 capture scene for the /components index card. The still
 * catches "hero-final-v3.png" half gone: its left side already drifting up
 * as dust while the right side is intact. It does that by pausing the
 * component's clock (`performance.now`, this route only) the moment the
 * front passes the middle, so light and dark freeze on the same frame. With
 * `?motion` it starts at rest and the video scenario deletes and undoes for real.
 */
export function DustDeleteCapture() {
	const rootRef = useRef<HTMLDivElement>(null);
	const [motion, setMotion] = useState(false);

	useEffect(() => {
		const root = rootRef.current;
		const isMotion = new URLSearchParams(window.location.search).has("motion");
		setMotion(isMotion);
		if (!root || isMotion) return;
		// Keeps the stage from shooting until the dust is frozen.
		const hold = root.animate([{ opacity: 1 }, { opacity: 1 }], {
			duration: 4000,
		});
		const now = performance.now.bind(performance);
		let frozenAt: number | null = null;
		performance.now = () => frozenAt ?? now();
		let frame = 0;
		const start = window.setTimeout(() => {
			const row = root.querySelectorAll<HTMLElement>(
				"[data-slot=dust-delete]",
			)[1];
			const content = row?.querySelector<HTMLElement>(
				"[data-slot=dust-delete-content]",
			);
			row
				?.querySelector<HTMLElement>("[data-slot=dust-delete-trigger]")
				?.click();
			const watch = () => {
				if (
					content &&
					maskFront(content) >= content.offsetWidth * STILL_FRONT
				) {
					frozenAt = now();
					requestAnimationFrame(() =>
						requestAnimationFrame(() => hold.finish()),
					);
					return;
				}
				frame = requestAnimationFrame(watch);
			};
			frame = requestAnimationFrame(watch);
		}, 300);
		return () => {
			window.clearTimeout(start);
			cancelAnimationFrame(frame);
			performance.now = now;
		};
	}, []);

	return (
		<div ref={rootRef} className="flex w-[20rem] flex-col gap-2.5">
			<div className="flex items-baseline justify-between px-1">
				<p className="font-medium text-sm">Downloads</p>
				<p className="text-muted-foreground text-xs tabular-nums">
					{files.length} files
				</p>
			</div>
			<ul aria-label="Downloads" className="flex flex-col gap-1.5">
				{files.map((file) => (
					<DustDelete
						as="li"
						key={file.id}
						// The still has no pill: it would fade in over the frozen frame.
						reverse={motion}
						haptics={false}
						collapse={motion ? "height" : "none"}
						deletedLabel={
							<>
								Deleted <span className="text-foreground">{file.name}</span>
							</>
						}
					>
						<FileRow file={file} />
					</DustDelete>
				))}
			</ul>
		</div>
	);
}
