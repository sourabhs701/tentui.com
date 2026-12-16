"use client";

import { useId, useState } from "react";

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

function SwatchLoupePreview() {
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
