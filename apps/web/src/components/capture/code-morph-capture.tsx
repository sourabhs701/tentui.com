"use client";

import { useEffect, useRef, useState } from "react";

import {
	CodeMorph,
	type CodeMorphHandle,
} from "@/registry/components/code-morph/code-morph";

// The still exporter emulates reduced motion, which makes this component swap
// snippets instantly. The card should show a morph in flight, so this route
// alone reports no preference.
if (
	typeof window !== "undefined" &&
	window.location.pathname.startsWith("/capture/code-morph/")
) {
	const matchMedia = window.matchMedia.bind(window);
	window.matchMedia = (query: string) =>
		matchMedia(query.includes("prefers-reduced-motion") ? "not all" : query);
}

const SNIPPETS = [
	`function Counter() {
  const n = useState(0)
  return <b>{n}</b>
}`,
	`function Counter() {
  const [n, setN] = useState(0)
  const inc = () => setN(n + 1)
  return <b onClick={inc}>{n}</b>
}`,
	`function Counter() {
  const { n, inc } = useCount()
  return <b onClick={inc}>{n}</b>
}`,
];

/**
 * The still freezes once the caret passes this x on the third line
 * (`setN(n + 1)` typing in), in the code's own px. Lines are 24px from a 12px
 * top padding, so the third starts at y 60; the band allows for zoom rounding.
 * That lands inside the caret's first, solid blink phase.
 */
const FREEZE_AT = { x: 200, top: 50, bottom: 75 } as const;

/**
 * Capture scene for the 480x360 gallery card. The still starts the first
 * morph and pauses it mid-flight, so a few characters are caught blurring in
 * with the caret at the front. `?motion` (the video) runs the real cycle.
 */
export function CodeMorphCapture() {
	const [motion, setMotion] = useState(false);
	const [paused, setPaused] = useState(false);
	const rootRef = useRef<HTMLDivElement>(null);
	const morphRef = useRef<CodeMorphHandle>(null);

	// One mount effect, so the hold exists before the stage (whose effect runs
	// after its children's) starts waiting for animations.
	useEffect(() => {
		if (new URLSearchParams(window.location.search).has("motion")) {
			setMotion(true);
			return;
		}
		const root = rootRef.current;
		if (!root) return;
		// Holds the stage open until the morph is frozen.
		const hold = root.animate([{ opacity: 1 }, { opacity: 1 }], {
			duration: 3000,
		});
		let frame = requestAnimationFrame(() => {
			morphRef.current?.next();
			const watch = () => {
				const caret = root.querySelector<HTMLElement>(
					'[data-slot="code-morph-caret"]',
				);
				const match = caret?.style.transform.match(
					/translate\(([\d.]+)px, ([\d.]+)px\)/,
				);
				const x = Number(match?.[1]);
				const y = Number(match?.[2]);
				if (
					(match && y >= FREEZE_AT.bottom) ||
					(match && y >= FREEZE_AT.top && x >= FREEZE_AT.x)
				) {
					setPaused(true);
					// Let the paused frame paint, then release the stage.
					frame = requestAnimationFrame(() => {
						frame = requestAnimationFrame(() => hold.finish());
					});
					return;
				}
				frame = requestAnimationFrame(watch);
			};
			frame = requestAnimationFrame(watch);
		});
		return () => {
			cancelAnimationFrame(frame);
			hold.cancel();
		};
	}, []);

	return (
		<div ref={rootRef} className="flex w-full justify-center">
			<CodeMorph
				ref={morphRef}
				snippets={SNIPPETS}
				language="tsx"
				title="counter.tsx"
				label="Counter component"
				autoPlay
				// The still steps once by hand, so its own cycle never fires.
				loopDelay={motion ? 1400 : 60_000}
				paused={motion ? undefined : paused}
				className="w-[21rem]"
			/>
		</div>
	);
}
