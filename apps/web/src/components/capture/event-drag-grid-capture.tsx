"use client";

import { useEffect, useRef, useState } from "react";

import {
	StudioWeek,
	sessions,
	week,
} from "@/registry/examples/event-drag-grid-preview";

// The still exporter emulates reduced motion, which keeps a held event flat.
// Only this route reports no preference.
if (
	typeof window !== "undefined" &&
	window.location.pathname.startsWith("/capture/event-drag-grid/")
) {
	const matchMedia = window.matchMedia.bind(window);
	window.matchMedia = (query: string) =>
		matchMedia(query.includes("prefers-reduced-motion") ? "not all" : query);
}

/** Pointer id for the scripted drag, so it never collides with the real mouse (id 1). */
const HOLD_POINTER = 77;

/**
 * Deterministic 4:3 capture scene for the /components index card. The still
 * holds "String trio" over Wednesday, where "Mix with Noor" has made room for
 * it. With `?motion` it starts at rest and the video scenario drags for real.
 */
export function EventDragGridCapture() {
	const root = useRef<HTMLDivElement>(null);
	const [events, setEvents] = useState(sessions);

	useEffect(() => {
		const element = root.current;
		if (!element) return;
		if (new URLSearchParams(window.location.search).has("motion")) return;
		// Keeps the stage from shooting until everything has settled.
		element.animate([{ opacity: 1 }, { opacity: 1 }], { duration: 2400 });
		const timer = window.setTimeout(() => {
			const area = element.querySelector<HTMLElement>(
				"[data-slot=event-drag-grid-area]",
			);
			const event = element
				.querySelector('[aria-label^="String trio"]')
				?.closest<HTMLElement>("[data-slot=event-drag-grid-event]");
			if (!area || !event) return;
			const day = area.getBoundingClientRect().width / 4;
			const box = event.getBoundingClientRect();
			const x = box.left + box.width / 2;
			const y = box.top + 20;
			const send = (type: string, dx: number, dy: number) =>
				event.dispatchEvent(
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
			const slot = box.height / 8;
			send("pointerdown", 0, 0);
			send("pointermove", 8, 0);
			send("pointermove", day + 6, slot * 2);
		}, 300);
		return () => window.clearTimeout(timer);
	}, []);

	return (
		<div ref={root} className="w-[34rem]">
			<StudioWeek
				haptics={false}
				events={events}
				onEventsChange={(next, { type }) => {
					setEvents(next);
					// Back to the start after the last step, so the clip loops.
					if (type === "create")
						window.setTimeout(() => setEvents(sessions), 1000);
				}}
				days={week.slice(0, 4)}
				startHour={8.5}
				endHour={14}
				hourHeight={64}
				className="[--event-drag-grid-day-min:0px] [--event-drag-grid-draft:#db2777]"
			/>
		</div>
	);
}
