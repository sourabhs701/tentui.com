"use client";

import { useState } from "react";
import { cn } from "@/lib/utils";
import {
	ChartBrush,
	type ChartBrushRange,
} from "@/registry/components/chart-brush/chart-brush";

const utcDay = { month: "short", day: "numeric", timeZone: "UTC" } as const;
const formatDay = new Intl.DateTimeFormat("en-US", utcDay);

/** Twelve weeks of signups with a launch spike in week seven. */
const signups = Array.from({ length: 84 }, (_, day) => {
	const base = 420 + day * 3;
	const weekend = day % 7 >= 5 ? -45 : 0;
	const launch = 380 * Math.exp(-(((day - 46) / 4) ** 2));
	const jitter = Math.sin(day * 7.31) * 14;
	return {
		date: Date.UTC(2026, 8, 1 + day),
		value: Math.round(base + weekend + launch + jitter),
	};
});

/** Two days of p95 latency, hourly, after a cache fix lands on day two. */
const latency = Array.from({ length: 48 }, (_, hour) => {
	const daily = Math.sin(((hour - 8) / 24) * Math.PI * 2) * 22;
	const fix = hour > 26 ? -64 : 0;
	const jitter = Math.sin(hour * 4.17) * 5;
	return {
		date: Date.UTC(2026, 10, 18, hour),
		value: Math.round(212 + daily + fix + jitter),
	};
});

const LAST_SIGNUP = signups.length - 1;
const PRESETS: { label: string; range: ChartBrushRange }[] = [
	{ label: "7D", range: { start: LAST_SIGNUP - 6, end: LAST_SIGNUP } },
	{ label: "14D", range: { start: LAST_SIGNUP - 13, end: LAST_SIGNUP } },
	{ label: "30D", range: { start: LAST_SIGNUP - 29, end: LAST_SIGNUP } },
	{ label: "All", range: { start: 0, end: LAST_SIGNUP } },
];

const cardClass =
	"w-full min-w-0 rounded-2xl border border-border/70 bg-background p-4 shadow-[0_1px_2px_rgba(0,0,0,0.03)] sm:p-5 dark:border-border/80 dark:shadow-none";

function ControlledBrush() {
	const [range, setRange] = useState<ChartBrushRange>({ start: 42, end: 55 });
	const [committed, setCommitted] = useState<ChartBrushRange | null>(null);
	const days = signups.slice(range.start, range.end + 1);
	const total = days.reduce((sum, day) => sum + day.value, 0);

	return (
		<section className={cardClass}>
			<ChartBrush
				label="Signups"
				data={signups}
				value={range}
				onValueChange={setRange}
				onValueCommit={setCommitted}
				minSpan={6}
				dateFormat={utcDay}
			/>
			<div className="mt-4 flex flex-wrap items-center justify-between gap-x-3 gap-y-2 border-border/60 border-t pt-3">
				<p className="text-muted-foreground text-xs tabular-nums">
					<span className="font-medium text-foreground">
						{total.toLocaleString("en-US")}
					</span>{" "}
					total
					<span className="px-1.5 text-muted-foreground/45">·</span>
					{formatDay.format(signups[range.start].date)} –{" "}
					{formatDay.format(signups[range.end].date)}
					{committed &&
					committed.start === range.start &&
					committed.end === range.end ? (
						<span className="ml-1.5 inline-block size-1.5 rounded-full bg-emerald-500 align-middle" />
					) : null}
				</p>
				<div
					role="group"
					aria-label="Range presets"
					className="inline-flex items-center gap-0.5 rounded-lg bg-muted/70 p-0.5 dark:bg-muted/50"
				>
					{PRESETS.map((preset) => {
						const active =
							range.start === preset.range.start &&
							range.end === preset.range.end;
						return (
							<button
								key={preset.label}
								type="button"
								aria-pressed={active}
								onClick={() => {
									setRange(preset.range);
									setCommitted(preset.range);
								}}
								className={cn(
									"h-6 rounded-md px-2 font-medium text-[11px] tabular-nums transition-[background-color,color,transform,box-shadow] duration-150 ease-[cubic-bezier(0.23,1,0.32,1)] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring/60 active:scale-[0.97] motion-reduce:transition-none motion-reduce:active:scale-100",
									active
										? "bg-background text-foreground shadow-[0_1px_2px_rgba(0,0,0,0.08)] dark:bg-card dark:shadow-[0_1px_2px_rgba(0,0,0,0.35)]"
										: "text-muted-foreground hover:text-foreground",
								)}
							>
								{preset.label}
							</button>
						);
					})}
				</div>
			</div>
		</section>
	);
}

function ChartBrushDemo() {
	return (
		<div className="flex w-full max-w-[460px] flex-col gap-5 px-1 py-2 sm:px-2 sm:py-3">
			<ControlledBrush />
			<section className={cardClass}>
				<ChartBrush
					label="p95 latency"
					data={latency}
					variant="line"
					positive="down"
					defaultValue={{ start: 14, end: 40 }}
					valueFormat={{
						style: "unit",
						unit: "millisecond",
						unitDisplay: "narrow",
						maximumFractionDigits: 0,
					}}
					dateFormat={{
						weekday: "short",
						hour: "numeric",
						timeZone: "UTC",
					}}
					height={140}
				/>
				<div className="mt-4 flex flex-wrap items-center justify-between gap-2 border-border/60 border-t pt-3 text-[11px] text-muted-foreground">
					<span>Line variant · lower is better</span>
					<span className="text-muted-foreground/75">
						Double-click to reset
					</span>
				</div>
			</section>
		</div>
	);
}

export default ChartBrushDemo;
