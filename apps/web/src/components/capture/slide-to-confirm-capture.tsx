"use client";

import { useEffect, useRef } from "react";

import { NightTrainCheckout } from "@/registry/examples/slide-to-confirm-preview";

// The still exporter emulates reduced motion, which keeps a held knob flat.
// Only this route reports no preference.
if (
	typeof window !== "undefined" &&
	window.location.pathname.startsWith("/capture/slide-to-confirm/")
) {
	const matchMedia = window.matchMedia.bind(window);
	window.matchMedia = (query: string) =>
		matchMedia(query.includes("prefers-reduced-motion") ? "not all" : query);
}

/** Pointer id for the scripted drag, so it never collides with the real mouse (id 1). */
const HOLD_POINTER = 77;

/**
 * Deterministic 4:3 capture scene for the /components index card. The still
 * holds the knob part of the way, with the label fading ahead of it. With
 * `?motion` it starts at rest and the video scenario drags for real.
 */
export function SlideToConfirmCapture() {
	const root = useRef<HTMLDivElement>(null);

	useEffect(() => {
		const element = root.current;
		if (!element) return;
		if (new URLSearchParams(window.location.search).has("motion")) return;
		// Keeps the stage from shooting until the held knob has settled.
		element.animate([{ opacity: 1 }, { opacity: 1 }], { duration: 1600 });
		const timer = window.setTimeout(() => {
			const button = element.querySelector<HTMLElement>(
				"[data-slot=slide-to-confirm]",
			);
			const handle = element.querySelector("[data-slot=slide-to-confirm-knob]");
			if (!button || !handle) return;
			const knob = handle.getBoundingClientRect();
			// A synthetic pointer can't be captured; the drag works without it.
			button.setPointerCapture = () => undefined;
			const x = knob.left + knob.width / 2;
			const y = knob.top + knob.height / 2;
			const send = (type: string, dx: number) =>
				handle.dispatchEvent(
					new PointerEvent(type, {
						bubbles: true,
						cancelable: true,
						pointerId: HOLD_POINTER,
						pointerType: "mouse",
						isPrimary: true,
						button: 0,
						buttons: 1,
						clientX: x + dx,
						clientY: y,
					}),
				);
			send("pointerdown", 0);
			send("pointermove", 8);
			send("pointermove", button.getBoundingClientRect().width * 0.19);
		}, 300);
		return () => window.clearTimeout(timer);
	}, []);

	return (
		<div ref={root} className="w-80">
			<NightTrainCheckout sound={false} haptics={false} resetDelay={1500} />
		</div>
	);
}
