"use client";

import { useId, useState, useSyncExternalStore } from "react";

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

/**
 * Phones: the 8-swatch `md` row is 346px, wider than a docs card on a ~400px
 * screen, so the preview steps down to `sm` (268px) instead of scrolling.
 */
const COMPACT_QUERY = "(max-width: 409px)";

function subscribeCompact(onChange: () => void) {
	const query = window.matchMedia(COMPACT_QUERY);
	query.addEventListener("change", onChange);
	return () => query.removeEventListener("change", onChange);
}

function SwatchLoupePreview() {
	const compact = useSyncExternalStore(
		subscribeCompact,
		() => window.matchMedia(COMPACT_QUERY).matches,
		() => false,
	);
	const labelId = useId();
	const [value, setValue] = useState("#3b82f6");
	const name = SWATCHES.find((swatch) => swatch.value === value)?.label;

	return (
		<div className="flex w-full max-w-[22rem] flex-col gap-2 pt-14">
			<div className="flex items-baseline justify-between px-2.5">
				<span id={labelId} className="font-medium text-[13px]">
					Accent colour
				</span>
				<span className="text-[12px] text-muted-foreground">{name}</span>
			</div>
			<SwatchLoupe
				aria-labelledby={labelId}
				swatches={SWATCHES}
				size={compact ? "sm" : "md"}
				value={value}
				onValueChange={setValue}
			/>
			<p className="px-2.5 text-[11.5px] text-muted-foreground">
				Drag across the swatches to scrub with the loupe.
			</p>
		</div>
	);
}

export default SwatchLoupePreview;
