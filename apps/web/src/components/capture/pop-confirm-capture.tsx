"use client";

import { useEffect, useRef } from "react";

import PopConfirmPreview from "@/registry/examples/pop-confirm-preview";

/** Ms from mount until the popover has sprung open and settled. */
const SETTLE = 900;

/**
 * The still shows the confirm popover open above Delete, at rest, since that's
 * the point of it. It presses the trigger on mount and holds the capture until
 * the spring settles. Motion takes load the page with `?motion` and start
 * closed, so the scripted cursor opens, cancels and confirms it.
 */
export function PopConfirmCapture() {
	const ref = useRef<HTMLDivElement>(null);

	useEffect(() => {
		const root = ref.current;
		if (!root || new URLSearchParams(window.location.search).has("motion")) {
			return;
		}
		// A no-op animation the capture stage waits for before it's ready.
		root.animate([{ opacity: 1 }, { opacity: 1 }], { duration: SETTLE });
		root
			.querySelector<HTMLElement>('[data-slot="pop-confirm-trigger"]')
			?.click();
	}, []);

	return (
		// The popover opens over Delete at the card's right edge, so the scene is
		// nudged left to centre the card and popover together.
		<div ref={ref} className="w-96 -translate-x-[27px]">
			{/* Opening by script lands focus on Cancel as if from the keyboard;
			    the still shows the pointer-opened look, without a focus ring. */}
			<style>{`[data-slot="pop-confirm-cancel"]:focus-visible{box-shadow:none}`}</style>
			<PopConfirmPreview />
		</div>
	);
}
