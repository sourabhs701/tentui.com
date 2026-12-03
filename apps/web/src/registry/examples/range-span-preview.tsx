"use client";

import { RangeSpan } from "@/registry/components/range-span/range-span";

const priceMarks = [
	{ value: 0, label: "$0" },
	{ value: 200, label: "$200" },
	{ value: 400, label: "$400" },
	{ value: 600, label: "$600" },
];

const formatUsd = (value: number) => `$${value}`;

function RangeSpanPreview() {
	return (
		<div className="w-full max-w-[320px] px-4 py-2">
			<RangeSpan
				label="Price range"
				min={0}
				max={600}
				step={10}
				minGap={40}
				defaultValue={[140, 440]}
				marks={priceMarks}
				format={formatUsd}
			/>
		</div>
	);
}

export default RangeSpanPreview;
