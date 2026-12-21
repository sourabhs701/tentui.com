"use client";

import { useEffect, useRef } from "react";

import { SwipeCards } from "@/registry/components/swipe-cards/swipe-cards";
import {
	PhoneScreen,
	TripCard,
	trips,
} from "@/registry/examples/swipe-cards-preview";

// The still exporter runs with reduced motion, which drops the card tilt this
// still is about. The deck itself still honours the setting everywhere else.
if (
	typeof window !== "undefined" &&
	window.location.pathname.startsWith("/capture/swipe-cards/")
) {
	const matchMedia = window.matchMedia.bind(window);
	window.matchMedia = (query: string) =>
		matchMedia(query.includes("prefers-reduced-motion") ? "not all" : query);
}

/** Pointer id for the scripted hold, so it never collides with the real mouse (id 1). */
const HOLD_POINTER = 77;

/**
 * Deterministic 4:3 capture scene for the /components index card. The still
 * holds the top card mid-drag to the right: tilted, its Like mark almost in,
 * the next card scaling up behind it. Motion takes load with `?motion` and
 * start at rest, so the video scenario does real drags, a fling and Undo.
 */
export function SwipeCardsCapture() {
	const rootRef = useRef<HTMLDivElement>(null);

	useEffect(() => {
		if (new URLSearchParams(window.location.search).has("motion")) return;
		const frame = requestAnimationFrame(() => {
			const top = rootRef.current?.querySelector<HTMLElement>(
				"[data-slot=swipe-cards-layer][data-top]",
			);
			if (!top) return;
			const rect = top.getBoundingClientRect();
			const x = rect.left + rect.width / 2;
			const y = rect.top + rect.height * 0.3;
			const init = { bubbles: true, pointerId: HOLD_POINTER, isPrimary: true };
			top.dispatchEvent(
				new PointerEvent("pointerdown", {
					...init,
					clientX: x,
					clientY: y,
					button: 0,
				}),
			);
			for (const step of [10, 24, 38, 50]) {
				window.dispatchEvent(
					new PointerEvent("pointermove", {
						...init,
						clientX: x + step,
						clientY: y - step * 0.12,
					}),
				);
			}
		});
		return () => cancelAnimationFrame(frame);
	}, []);

	return (
		<div ref={rootRef} className="w-[21.5rem]">
			<PhoneScreen>
				<SwipeCards label="Trip ideas" className="h-full" haptics={false}>
					{trips.slice(0, 5).map((trip) => (
						<TripCard key={trip.id} trip={trip} />
					))}
				</SwipeCards>
			</PhoneScreen>
		</div>
	);
}
