"use client";

import { useEffect, useRef, useState } from "react";

import MentionFieldPreview from "@/registry/examples/mention-field-preview";

/** Ms from typing "@" until the list has settled. */
const SETTLE = 500;

/**
 * The still shows the two default pills with "@" typed and the suggestion
 * list open below, since that's the point of it. Motion takes (`?motion`)
 * start focused and empty, so the scripted typing opens the list and adds
 * pills.
 */
export function MentionFieldCapture() {
	const ref = useRef<HTMLDivElement>(null);
	const [motion, setMotion] = useState<boolean | null>(null);

	useEffect(() => {
		setMotion(new URLSearchParams(window.location.search).has("motion"));
	}, []);

	useEffect(() => {
		const root = ref.current;
		const input = root?.querySelector<HTMLInputElement>(
			'[data-slot="mention-field-input"]',
		);
		if (motion === null || !root || !input) return;
		input.focus({ preventScroll: true });
		if (motion) return;
		// A no-op animation the capture stage waits for before it's ready.
		root.animate([{ opacity: 1 }, { opacity: 1 }], { duration: SETTLE });
		// Typed as text input, so the field reacts as it does to keys.
		const timer = setTimeout(() => {
			input.focus({ preventScroll: true });
			document.execCommand("insertText", false, "@");
		}, 100);
		return () => clearTimeout(timer);
	}, [motion]);

	if (motion === null) return null;
	return (
		// The take keeps the field focused, so drop its focus ring: media shows
		// no focus styling.
		<div
			ref={ref}
			className="flex w-full justify-center"
			data-capture="mention-field"
		>
			<style>
				{
					'[data-capture="mention-field"] [data-slot="mention-field-control"]{border-color:var(--border)!important;box-shadow:none!important}'
				}
			</style>
			<MentionFieldPreview />
		</div>
	);
}
