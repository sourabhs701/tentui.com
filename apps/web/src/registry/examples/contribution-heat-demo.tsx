"use client";

import { useState } from "react";

import {
	ContributionHeat,
	type ContributionHeatDay,
	type ContributionHeatSize,
	type ContributionHeatTone,
} from "@/registry/components/contribution-heat/contribution-heat";

const DEMO_MILESTONES: Record<string, { label: string; detail: string }> = {
	"2026-06-19": {
		label: "Core primitives",
		detail: "Published foundational gesture and focus hooks.",
	},
	"2026-07-17": {
		label: "Dark mode audit",
		detail: "Calibrated surface contrast and hairline borders.",
	},
	"2026-08-14": {
		label: "v2.4 release",
		detail: "Shipped registry validation and keyboard parity.",
	},
	"2026-09-18": {
		label: "Registry overhaul",
		detail: "Added automated type tables and source indexing.",
	},
	"2026-10-08": {
		label: "Motion springs pass",
		detail: "Tuned critically damped springs and reduced motion.",
	},
	"2026-10-29": {
		label: "v2.8 launch",
		detail: "Shipped six new interactive components.",
	},
	"2026-11-12": {
		label: "Sprint 1 ship",
		detail: "Rolled out automated preview captures and CDN media.",
	},
};

function buildDemoData(): ContributionHeatDay[] {
	// Saturday end aligns 26 full Sun–Sat weeks into a clean, edge-to-edge rectangle.
	const end = new Date(Date.UTC(2026, 10, 21));
	const totalDays = 26 * 7;
	const start = new Date(end.getTime() - (totalDays - 1) * 86_400_000);
	const rows: ContributionHeatDay[] = [];

	for (let i = 0; i < totalDays; i++) {
		const date = new Date(start.getTime() + i * 86_400_000);
		const iso = date.toISOString().slice(0, 10);
		const dow = date.getUTCDay();
		const week = Math.floor(i / 7);

		const hash = Math.sin(i * 19.317 + 41.91) * 43758.5453;
		const rand = hash - Math.floor(hash);
		const isWeekend = dow === 0 || dow === 6;
		const sprintWave = Math.sin((week / 4) * Math.PI) * 0.5 + 0.5;

		let count = 0;
		const milestone = DEMO_MILESTONES[iso];
		if (milestone) {
			count = 15 + (i % 6);
		} else if (isWeekend) {
			count = rand > 0.72 ? Math.ceil(rand * 3) : 0;
		} else if (rand > 0.16) {
			count = Math.max(1, Math.round(rand * 11 * (0.5 + sprintWave * 0.85)));
		}

		rows.push({
			date: iso,
			count,
			...(milestone ? { label: milestone.label } : {}),
		});
	}

	return rows;
}

const DEMO_DATA = buildDemoData();

const TONES: Array<{ id: ContributionHeatTone; label: string; dot: string }> = [
	{
		id: "emerald",
		label: "Emerald",
		dot: "bg-[#1ea463] dark:bg-[#41cf8b]",
	},
	{
		id: "graphite",
		label: "Graphite",
		dot: "bg-zinc-700 dark:bg-zinc-200",
	},
	{
		id: "amber",
		label: "Amber",
		dot: "bg-[#dc8218] dark:bg-[#f0a93c]",
	},
	{
		id: "cobalt",
		label: "Cobalt",
		dot: "bg-[#2f76e6] dark:bg-[#6aa6ff]",
	},
];

const SIZES: Array<{ id: ContributionHeatSize; label: string }> = [
	{ id: "sm", label: "S" },
	{ id: "md", label: "M" },
	{ id: "lg", label: "L" },
];

export default function ContributionHeatDemo() {
	const [tone, setTone] = useState<ContributionHeatTone>("emerald");
	const [size, setSize] = useState<ContributionHeatSize>("md");
	const [loupe, setLoupe] = useState(true);
	return (
		<div className="flex w-full min-w-0 max-w-2xl flex-col items-center gap-4 px-2 py-5 sm:px-0">
			{/* Single unified quiet toolbar */}
			<div className="inline-flex max-w-full items-center justify-center gap-0.5 rounded-full border border-border/70 bg-card/80 px-1 py-1 text-xs shadow-[0_1px_2px_rgba(0,0,0,0.03)] sm:gap-1 sm:px-1.5 dark:border-white/[0.08] dark:bg-card/70">
				<div
					role="group"
					aria-label="Color tone"
					className="inline-flex items-center gap-0.5 px-0.5"
				>
					{TONES.map((item) => {
						const active = tone === item.id;
						return (
							<button
								key={item.id}
								type="button"
								aria-label={`${item.label} tone`}
								aria-pressed={active}
								title={item.label}
								onClick={() => setTone(item.id)}
								className="inline-flex size-6 cursor-pointer items-center justify-center rounded-full transition-[scale] duration-150 ease-out focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-foreground/60 active:scale-95 motion-reduce:transition-none motion-reduce:active:scale-100 sm:size-7"
							>
								<span
									aria-hidden="true"
									className={`size-2.5 rounded-full transition-[scale,box-shadow,opacity] duration-150 ease-out motion-reduce:transition-none sm:size-3 ${item.dot} ${
										active
											? "scale-105 ring-2 ring-foreground/25 ring-offset-2 ring-offset-card motion-reduce:scale-100 dark:ring-white/35"
											: "opacity-75 hover:opacity-100"
									}`}
								/>
							</button>
						);
					})}
				</div>

				<span
					aria-hidden="true"
					className="mx-0.5 h-3.5 w-px bg-border/80 sm:mx-1"
				/>

				<div
					role="group"
					aria-label="Grid size"
					className="inline-flex items-center gap-0.5"
				>
					{SIZES.map((item) => {
						const active = size === item.id;
						return (
							<button
								key={item.id}
								type="button"
								aria-label={`Size ${item.id}`}
								aria-pressed={active}
								onClick={() => setSize(item.id)}
								className={`inline-flex h-6 min-w-5 cursor-pointer items-center justify-center rounded-full px-1.5 font-medium text-[11px] transition-[background-color,color,scale] duration-150 ease-out focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-foreground/60 active:scale-95 motion-reduce:transition-none motion-reduce:active:scale-100 sm:min-w-6 sm:px-2 ${
									active
										? "bg-foreground/[0.08] text-foreground dark:bg-white/[0.11]"
										: "text-muted-foreground/75 hover:text-foreground"
								}`}
							>
								{item.label}
							</button>
						);
					})}
				</div>

				<span
					aria-hidden="true"
					className="mx-0.5 h-3.5 w-px bg-border/80 sm:mx-1"
				/>

				<button
					type="button"
					aria-pressed={loupe}
					onClick={() => setLoupe((prev) => !prev)}
					className={`inline-flex h-6 cursor-pointer items-center gap-1.5 rounded-full px-2 font-medium text-[11px] transition-[background-color,color,scale] duration-150 ease-out focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-foreground/60 active:scale-95 motion-reduce:transition-none motion-reduce:active:scale-100 sm:px-2.5 ${
						loupe
							? "bg-foreground/[0.08] text-foreground dark:bg-white/[0.11]"
							: "text-muted-foreground/75 hover:text-foreground"
					}`}
				>
					<span
						aria-hidden="true"
						className={`size-1.5 rounded-full transition-colors duration-150 ${
							loupe ? "bg-foreground/80" : "bg-muted-foreground/35"
						}`}
					/>
					Loupe
				</button>
			</div>

			<div className="flex w-full justify-center">
				<ContributionHeat
					aria-label="Repository commits over 26 weeks"
					data={DEMO_DATA}
					loupe={loupe}
					size={size}
					summaryLabel="Last 26 weeks"
					tone={tone}
					unit={["commit", "commits"]}
					weeks={26}
				/>
			</div>
		</div>
	);
}
