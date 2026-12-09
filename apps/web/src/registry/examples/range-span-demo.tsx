"use client";

import { useState } from "react";

import { RangeSpan } from "@/registry/components/range-span/range-span";

const priceMarks = [
	{ value: 0, label: "$0" },
	{ value: 250, label: "$250" },
	{ value: 500, label: "$500" },
	{ value: 750, label: "$750" },
	{ value: 1000, label: "$1k" },
];

const formatCurrency = (value: number) =>
	value >= 1000
		? `$${(value / 1000).toFixed(value % 1000 === 0 ? 0 : 1)}k`
		: `$${value}`;

const formatHour = (value: number) => {
	const hours = Math.floor(value);
	const minutes = Math.round((value - hours) * 60);
	return `${String(hours).padStart(2, "0")}:${String(minutes).padStart(2, "0")}`;
};

const presets: ReadonlyArray<{ label: string; value: [number, number] }> = [
	{ label: "Tight", value: [40, 60] },
	{ label: "Balanced", value: [20, 80] },
	{ label: "Full", value: [0, 100] },
];

function ControlledRange() {
	const [span, setSpan] = useState<[number, number]>([20, 80]);
	const [committed, setCommitted] = useState<string | null>(null);

	return (
		<div className="flex min-w-0 flex-col gap-4">
			<RangeSpan
				label="Exposure window"
				value={span}
				onValueChange={setSpan}
				onValueCommit={(next) => setCommitted(`${next[0]}–${next[1]}`)}
				step={5}
			/>
			<div className="flex flex-wrap items-center justify-between gap-2.5">
				<div
					role="group"
					aria-label="Exposure presets"
					className="inline-flex items-center rounded-lg bg-foreground/[0.05] p-0.5 dark:bg-foreground/[0.08]"
				>
					{presets.map((preset) => {
						const active =
							span[0] === preset.value[0] && span[1] === preset.value[1];
						return (
							<button
								key={preset.label}
								type="button"
								aria-pressed={active}
								onClick={() => {
									setSpan(preset.value);
									setCommitted(`${preset.value[0]}–${preset.value[1]}`);
								}}
								className={
									active
										? "inline-flex h-7 cursor-pointer items-center justify-center rounded-md bg-background px-2.5 font-medium text-foreground text-xs shadow-[0_1px_2px_rgba(0,0,0,0.08)] transition-[color,background-color,box-shadow,scale] duration-150 ease-[cubic-bezier(0.23,1,0.32,1)] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring/60 active:scale-[0.97] motion-reduce:transition-none motion-reduce:active:scale-100 dark:bg-foreground/15 dark:shadow-none"
										: "inline-flex h-7 cursor-pointer items-center justify-center rounded-md px-2.5 font-medium text-muted-foreground text-xs transition-[color,background-color,scale] duration-150 ease-[cubic-bezier(0.23,1,0.32,1)] hover:text-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring/60 active:scale-[0.97] motion-reduce:transition-none motion-reduce:active:scale-100"
								}
							>
								{preset.label}
							</button>
						);
					})}
				</div>
				<span className="text-muted-foreground/80 text-xs tabular-nums tracking-[-0.01em]">
					{committed ? `Committed ${committed}` : "Drag or pick preset"}
				</span>
			</div>
		</div>
	);
}

function RangeSpanDemo() {
	return (
		<div className="flex w-full max-w-[380px] flex-col divide-y divide-border/60 px-4 py-2 sm:px-5">
			<div className="py-5 first:pt-1">
				<RangeSpan
					label="Budget"
					min={0}
					max={1000}
					step={25}
					minGap={50}
					defaultValue={[200, 750]}
					marks={priceMarks}
					format={formatCurrency}
				/>
			</div>

			<div className="py-5">
				<RangeSpan
					label="Active hours"
					liveLabels="auto"
					min={0}
					max={24}
					step={0.5}
					minGap={2}
					defaultValue={[9, 17]}
					format={formatHour}
				/>
			</div>

			<div className="py-5">
				<ControlledRange />
			</div>

			<div className="py-5">
				<RangeSpan
					label="Temperature"
					liveLabels="header"
					size="sm"
					min={16}
					max={30}
					step={0.5}
					minGap={1}
					defaultValue={[19.5, 24]}
					format={(value) => `${value.toFixed(1)}°C`}
				/>
			</div>

			<div className="py-5 last:pb-1">
				<RangeSpan
					label="Locked range"
					liveLabels="header"
					size="sm"
					defaultValue={[30, 70]}
					disabled
				/>
			</div>
		</div>
	);
}

export default RangeSpanDemo;
