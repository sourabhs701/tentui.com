"use client";

import { useState } from "react";
import { cn } from "@/lib/utils";
import { SparklineStat } from "@/registry/components/sparkline-stat/sparkline-stat";

const formatDay = new Intl.DateTimeFormat("en-US", {
	month: "short",
	day: "numeric",
	timeZone: "UTC",
});
const dayLabel = (index: number) =>
	formatDay.format(Date.UTC(2026, 10, 4 + index));

const DATASETS = {
	up: [
		0.42, 0.45, 0.44, 0.49, 0.53, 0.51, 0.56, 0.6, 0.58, 0.63, 0.67, 0.66, 0.71,
		0.74,
	],
	down: [
		0.74, 0.72, 0.73, 0.68, 0.66, 0.67, 0.61, 0.58, 0.6, 0.55, 0.51, 0.52, 0.47,
		0.44,
	],
	flat: Array.from({ length: 14 }, () => 0.58),
	single: [0.58],
	empty: [],
} satisfies Record<string, number[]>;

type DatasetKey = keyof typeof DATASETS;
type FormatKey = "currency" | "percent" | "compact";

/** Each format reads the same 0–1 series as a different metric. */
const FORMATS: Record<
	FormatKey,
	{ label: string; scale: number; format: (n: number) => string }
> = {
	currency: {
		label: "Revenue",
		scale: 80_000,
		format: (n) =>
			new Intl.NumberFormat("en-US", {
				style: "currency",
				currency: "USD",
				maximumFractionDigits: 0,
			}).format(n),
	},
	percent: {
		label: "Retention",
		scale: 1,
		format: (n) =>
			new Intl.NumberFormat("en-US", {
				style: "percent",
				maximumFractionDigits: 1,
			}).format(n),
	},
	compact: {
		label: "Page views",
		scale: 2_400_000,
		format: (n) =>
			new Intl.NumberFormat("en-US", {
				notation: "compact",
				maximumFractionDigits: 1,
			}).format(n),
	},
};

/** Two weeks of visitors and sign-up rate, for the synced pair. */
const visitors = Array.from({ length: 14 }, (_, day) =>
	Math.round(3200 + day * 85 + Math.sin(day * 1.3) * 260),
);
const latency = Array.from({ length: 14 }, (_, day) =>
	Math.round(248 - day * 6 + Math.sin(day * 1.7) * 14),
);

const cardClass =
	"w-full min-w-0 rounded-2xl border border-border/70 bg-background p-4 shadow-[0_1px_2px_rgba(0,0,0,0.03)] sm:p-5 dark:border-border/80 dark:bg-card/40 dark:shadow-none";

function Segmented<T extends string>({
	label,
	options,
	value,
	onChange,
}: {
	label: string;
	options: { value: T; label: string }[];
	value: T;
	onChange: (value: T) => void;
}) {
	return (
		<div
			role="group"
			aria-label={label}
			className="inline-flex w-fit items-center gap-0.5 rounded-lg bg-muted/70 p-0.5 dark:bg-muted/50"
		>
			{options.map((option) => {
				const active = option.value === value;
				return (
					<button
						key={option.value}
						type="button"
						aria-pressed={active}
						onClick={() => onChange(option.value)}
						className={cn(
							"h-6 rounded-md px-2 font-medium text-[11px] transition-[background-color,color,scale,box-shadow] duration-150 ease-[cubic-bezier(0.23,1,0.32,1)] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring/60 active:scale-[0.97] motion-reduce:transition-none motion-reduce:active:scale-100",
							active
								? "bg-background text-foreground shadow-[0_1px_2px_rgba(0,0,0,0.08)] dark:bg-card dark:shadow-[0_1px_2px_rgba(0,0,0,0.35)]"
								: "text-muted-foreground hover:text-foreground",
						)}
					>
						{option.label}
					</button>
				);
			})}
		</div>
	);
}

function PlaygroundTile() {
	const [dataset, setDataset] = useState<DatasetKey>("up");
	const [formatKey, setFormatKey] = useState<FormatKey>("currency");
	const [showDelta, setShowDelta] = useState(true);

	const { label, scale, format } = FORMATS[formatKey];
	const data = DATASETS[dataset].map((v) =>
		formatKey === "percent" ? v : Math.round(v * scale),
	);
	const first = data[0];
	const latest = data[data.length - 1];
	const change =
		first !== undefined && latest !== undefined && first !== 0
			? (latest - first) / first
			: 0;

	return (
		<section className={cardClass}>
			<SparklineStat
				label={label}
				data={data}
				format={format}
				formatLabel={dayLabel}
				caption="Last 14 days"
				delta={
					showDelta && data.length > 1
						? { value: change, format: "percent" }
						: undefined
				}
			/>
			<div className="mt-4 flex flex-col gap-2 border-border/60 border-t pt-3">
				<Segmented
					label="Dataset"
					value={dataset}
					onChange={setDataset}
					options={[
						{ value: "up", label: "Up" },
						{ value: "down", label: "Down" },
						{ value: "flat", label: "Flat" },
						{ value: "single", label: "Single" },
						{ value: "empty", label: "Empty" },
					]}
				/>
				<div className="flex flex-wrap items-center justify-between gap-2">
					<Segmented
						label="Format"
						value={formatKey}
						onChange={setFormatKey}
						options={[
							{ value: "currency", label: "Currency" },
							{ value: "percent", label: "Percent" },
							{ value: "compact", label: "Compact" },
						]}
					/>
					<Segmented
						label="Delta badge"
						value={showDelta ? "on" : "off"}
						onChange={(next) => setShowDelta(next === "on")}
						options={[
							{ value: "on", label: "Delta" },
							{ value: "off", label: "None" },
						]}
					/>
				</div>
			</div>
		</section>
	);
}

/** Two tiles share one controlled `activeIndex`, so hovering either scrubs both. */
function SyncedTiles() {
	const [activeIndex, setActiveIndex] = useState<number | null>(null);
	return (
		<section className={cn(cardClass, "grid gap-5 sm:grid-cols-2")}>
			<SparklineStat
				label="Visitors"
				data={visitors}
				formatLabel={dayLabel}
				caption="Last 14 days"
				activeIndex={activeIndex}
				onActiveIndexChange={setActiveIndex}
				variant="line"
				height={48}
			/>
			<SparklineStat
				label="p95 latency"
				data={latency}
				format={(n) => `${n} ms`}
				formatLabel={dayLabel}
				caption="Last 14 days"
				positive="down"
				activeIndex={activeIndex}
				onActiveIndexChange={setActiveIndex}
				variant="line"
				height={48}
			/>
		</section>
	);
}

function SparklineStatDemo() {
	return (
		<div className="flex w-full max-w-[460px] flex-col gap-5 px-1 py-2 sm:px-2 sm:py-3">
			<PlaygroundTile />
			<SyncedTiles />
		</div>
	);
}

export default SparklineStatDemo;
