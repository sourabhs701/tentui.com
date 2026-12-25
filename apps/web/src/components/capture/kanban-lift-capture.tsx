"use client";

import { useEffect, useRef } from "react";

import { RepairBoard } from "@/registry/examples/kanban-lift-preview";

// The still exporter emulates reduced motion, which keeps the held card level
// and flat. Only this route reports no preference.
if (
	typeof window !== "undefined" &&
	window.location.pathname.startsWith("/capture/kanban-lift/")
) {
	const matchMedia = window.matchMedia.bind(window);
	window.matchMedia = (query: string) =>
		matchMedia(query.includes("prefers-reduced-motion") ? "not all" : query);
}

/** Pointer id for the scripted drag, so it never collides with the real mouse (id 1). */
const HOLD_POINTER = 77;

/**
 * Deterministic 4:3 capture scene for the /components index card. The still
 * holds "Surly Straggler" by its right edge over the stand: it hangs at its rest
 * angle, and a slot is open for it. With `?motion` it starts at rest and the
 * video scenario drags for real.
 */
export function KanbanLiftCapture() {
	const root = useRef<HTMLDivElement>(null);

	useEffect(() => {
		const element = root.current;
		if (!element) return;
		if (new URLSearchParams(window.location.search).has("motion")) {
			// The stage centres the board. Keep its first height, so the columns
			// don't move up and down as the board grows and shrinks.
			element.style.height = `${element.offsetHeight}px`;
			return;
		}
		// With a card out of the tallest column the scene sits high in its box.
		element.style.translate = "0 38px";
		// Keeps the stage from shooting until the card hangs still.
		element.animate([{ opacity: 1 }, { opacity: 1 }], { duration: 2600 });
		const timer = window.setTimeout(() => {
			const card = element.querySelectorAll<HTMLElement>(
				"[data-slot=kanban-lift-card]",
			)[1];
			if (!card) return;
			const box = card.getBoundingClientRect();
			const zoom = box.width / card.offsetWidth;
			const x = box.right - 10 * zoom;
			const y = box.top + 14 * zoom;
			const send = (type: string, dx: number, dy: number) =>
				card.dispatchEvent(
					new PointerEvent(type, {
						bubbles: true,
						cancelable: true,
						pointerId: HOLD_POINTER,
						pointerType: "mouse",
						isPrimary: true,
						button: 0,
						buttons: 1,
						clientX: x + dx * zoom,
						clientY: y + dy * zoom,
					}),
				);
			send("pointerdown", 0, 0);
			send("pointermove", 8, 0);
			send("pointermove", 118, 26);
		}, 300);
		return () => window.clearTimeout(timer);
	}, []);

	return (
		<div ref={root} className="w-[33rem]">
			<RepairBoard haptics={false} columnClassName="min-w-0" />
		</div>
	);
}
