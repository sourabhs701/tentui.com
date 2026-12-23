"use client";

import { type ReactNode, useState } from "react";

import {
	PrecisionScrub,
	type PrecisionScrubZone,
} from "@/registry/components/precision-scrub/precision-scrub";

/** Two zones, close to the track: enough for a compact panel. */
const compactZones: PrecisionScrubZone[] = [
	{ distance: 0, speed: 1, label: "Coarse" },
	{ distance: 32, speed: 0.2, label: "Precise" },
];

const dollars = new Intl.NumberFormat("en-US", {
	style: "currency",
	currency: "USD",
	maximumFractionDigits: 0,
});

function formatTimecode(frames: number) {
	const pad = (part: number) => String(part).padStart(2, "0");
	const seconds = Math.floor(frames / 24);
	return `${pad(Math.floor(seconds / 60))}:${pad(seconds % 60)}:${pad(frames % 24)}`;
}

function Section({ title, children }: { title: string; children: ReactNode }) {
	return (
		<section className="flex w-full flex-col gap-3">
			<p className="font-medium text-muted-foreground text-xs">{title}</p>
			{children}
		</section>
	);
}

function TrimPoint() {
	const [scrubbing, setScrubbing] = useState(false);
	const [speed, setSpeed] = useState(1);
	const [committed, setCommitted] = useState(1932);

	return (
		<div className="flex flex-col gap-2">
			<PrecisionScrub
				label="Trim start"
				defaultValue={1932}
				max={4320}
				largeStep={24}
				ticks={[1, 6, 24, 120, 240, 720]}
				format={formatTimecode}
				onScrubbingChange={(next) => {
					setScrubbing(next);
					setSpeed(1);
				}}
				onZoneChange={(zone) => setSpeed(zone.speed)}
				onValueCommit={setCommitted}
			/>
			<p className="text-muted-foreground text-xs tabular-nums">
				{scrubbing
					? `Playback paused, scrubbing at ${speed}×`
					: `Cut at ${formatTimecode(committed)}`}
			</p>
		</div>
	);
}

function PrecisionScrubDemo() {
	return (
		<div className="flex w-full max-w-sm flex-col gap-9 py-4">
			<Section title="Frame by frame, 24 fps">
				<TrimPoint />
			</Section>

			<Section title="Long range">
				<PrecisionScrub
					label="Budget"
					defaultValue={184_000}
					min={50_000}
					max={2_000_000}
					step={1000}
					format={(value) => dollars.format(value)}
					startLabel="$50k"
					endLabel="$2M"
				/>
			</Section>

			<Section title="Custom zones, small">
				<PrecisionScrub
					label="Exposure"
					size="sm"
					min={-5}
					max={5}
					step={0.01}
					defaultValue={0.35}
					zones={compactZones}
					hint={null}
					format={(value) => `${value > 0 ? "+" : ""}${value.toFixed(2)} EV`}
				/>
			</Section>

			<Section title="Disabled">
				<PrecisionScrub label="Gain" defaultValue={42} disabled />
			</Section>
		</div>
	);
}

export default PrecisionScrubDemo;
