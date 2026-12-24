"use client";

import { useEffect, useRef } from "react";

import { PackingBoard } from "@/registry/examples/magnetic-dropzone-preview";

// The still exporter emulates reduced motion, which keeps the targets from
// bending at all. Only this route reports no preference.
if (
	typeof window !== "undefined" &&
	window.location.pathname.startsWith("/capture/magnetic-dropzone/")
) {
	const matchMedia = window.matchMedia.bind(window);
	window.matchMedia = (query: string) =>
		matchMedia(query.includes("prefers-reduced-motion") ? "not all" : query);
}

/** Pointer id for the scripted drag, so it never collides with the real mouse (id 1). */
const HOLD_POINTER = 77;

/**
 * Deterministic 4:3 capture scene for the /components index card. The still
 * holds the battery just under the bags: Carry-on has reached out and taken
 * hold of it, Checked has backed away. With `?motion` it starts at rest and the video scenario drags for real.
 */
export function MagneticDropzoneCapture() {
	const root = useRef<HTMLDivElement>(null);

	useEffect(() => {
		const element = root.current;
		if (!element || new URLSearchParams(window.location.search).has("motion"))
			return;
		// Keeps the stage from shooting until the held drag has settled.
		element.animate([{ opacity: 1 }, { opacity: 1 }], { duration: 1800 });
		const timer = window.setTimeout(() => {
			const item = element.querySelector<HTMLElement>("[aria-label=Battery]");
			if (!item) return;
			const box = item.getBoundingClientRect();
			const x = box.left + box.width / 2;
			const y = box.top + box.height / 2;
			const send = (type: string, dx: number, dy: number) =>
				item.dispatchEvent(
					new PointerEvent(type, {
						bubbles: true,
						cancelable: true,
						pointerId: HOLD_POINTER,
						pointerType: "mouse",
						isPrimary: true,
						button: 0,
						buttons: 1,
						clientX: x + dx,
						clientY: y + dy,
					}),
				);
			send("pointerdown", 0, 0);
			const zoom = box.width / item.offsetWidth;
			send("pointermove", 0, -8);
			send("pointermove", 26 * zoom, -20 * zoom);
		}, 300);
		return () => window.clearTimeout(timer);
	}, []);

	return (
		<div ref={root} className="w-[21rem]">
			<PackingBoard haptics={false} />
		</div>
	);
}
