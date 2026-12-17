"use client";

import { useEffect, useRef, useState } from "react";

import {
	SwatchLoupe,
	type SwatchLoupeSwatch,
} from "@/registry/components/swatch-loupe/swatch-loupe";

const SWATCHES: SwatchLoupeSwatch[] = [
	{ value: "#f43f5e", label: "Rose" },
	{ value: "#f97316", label: "Tangerine" },
	{ value: "#facc15", label: "Sunflower" },
	{ value: "#22c55e", label: "Fern" },
	{ value: "#14b8a6", label: "Lagoon" },
	{ value: "#3b82f6", label: "Cobalt" },
	{ value: "#8b5cf6", label: "Violet" },
	{ value: "#f5f5f4", label: "Chalk" },
];

/** Ms the still waits so the lifted loupe has settled over its swatch. */
const STILL_SETTLE = 1100;

const pointer = (type: string, x: number, y: number) =>
	new PointerEvent(type, {
		bubbles: true,
		cancelable: true,
		pointerId: 1,
		pointerType: "mouse",
		isPrimary: true,
		button: 0,
		buttons: 1,
		clientX: x,
		clientY: y,
	});

/**
 * Deterministic 4:3 capture scene for the /components index card. The still
 * shows the loupe lifted mid-drag over "Lagoon" while "Cobalt" stays selected.
 * The video starts at rest and scrubs for real: Cobalt → Sunflower, release,
 * then back to Cobalt, so the clip loops.
 */
export function SwatchLoupeCapture() {
	const ref = useRef<HTMLDivElement>(null);
	const [value, setValue] = useState("#3b82f6");

	useEffect(() => {
		const root = ref.current;
		if (!root || new URLSearchParams(window.location.search).has("motion")) {
			return;
		}
		root.animate([{ opacity: 1 }, { opacity: 1 }], { duration: STILL_SETTLE });
		const timer = window.setTimeout(() => {
			const swatch = (label: string) =>
				root.querySelector<HTMLElement>(
					`[data-slot="swatch-loupe-swatch"][aria-label="${label}"]`,
				);
			const from = swatch("Cobalt")?.getBoundingClientRect();
			const to = swatch("Lagoon")?.getBoundingClientRect();
			if (!from || !to) return;
			const y = from.top + from.height / 2;
			const start = from.left + from.width / 2;
			const end = to.left + to.width * 0.45;
			const target = swatch("Cobalt");
			target?.dispatchEvent(pointer("pointerdown", start, y));
			for (let step = 1; step <= 6; step++) {
				target?.dispatchEvent(
					pointer("pointermove", start + ((end - start) * step) / 6, y),
				);
			}
		}, 150);
		return () => window.clearTimeout(timer);
	}, []);

	return (
		<div ref={ref} className="flex w-[22rem] flex-col gap-2 pt-16">
			<div className="flex items-baseline justify-between px-2.5">
				<span
					id="swatch-loupe-capture-label"
					className="font-medium text-[13px]"
				>
					Accent colour
				</span>
				<span className="text-[12px] text-muted-foreground">
					{SWATCHES.find((swatch) => swatch.value === value)?.label}
				</span>
			</div>
			<SwatchLoupe
				aria-labelledby="swatch-loupe-capture-label"
				swatches={SWATCHES}
				value={value}
				onValueChange={setValue}
				haptics={false}
				sound={false}
			/>
		</div>
	);
}
