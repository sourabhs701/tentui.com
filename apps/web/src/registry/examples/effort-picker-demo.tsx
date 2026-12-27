"use client";

import { type MotionValue, motion, useTransform } from "motion/react";
import { type ReactNode, useState } from "react";

import {
	type DefaultEffort,
	defaultEffortLevels,
	EffortFace,
	EffortPicker,
} from "@/registry/components/effort-picker/effort-picker";

function Section({ title, children }: { title: string; children: ReactNode }) {
	return (
		<section className="flex w-full flex-col gap-3">
			<p className="font-medium text-muted-foreground text-sm">{title}</p>
			{children}
		</section>
	);
}

function Controlled() {
	const [effort, setEffort] = useState<DefaultEffort>("high");
	const index = defaultEffortLevels.findIndex(({ value }) => value === effort);

	return (
		<div className="flex flex-col gap-4">
			<EffortPicker size="lg" value={effort} onValueChange={setEffort} />
			<div className="flex items-center gap-2.5 self-center rounded-full border py-1.5 ps-3 pe-4 text-sm">
				<EffortFace intensity={index / 3} className="w-7" />
				<span>
					Effort: <span className="font-medium">{effort}</span>
				</span>
			</div>
		</div>
	);
}

const workout = [
	{ value: "rest", label: "Rest" },
	{ value: "easy", label: "Easy" },
	{ value: "steady", label: "Steady" },
	{ value: "hard", label: "Hard" },
	{ value: "sprint", label: "Sprint" },
] as const;

const spice = [
	{ value: "mild", label: "Mild", color: "#f5b942" },
	{ value: "hot", label: "Hot", color: "#f0702e" },
	{ value: "inferno", label: "Inferno", color: "#d92b2b" },
] as const;

/** Any glyph can read the same 0 to 1 value the character does. */
function Flame({ intensity }: { intensity: MotionValue<number> }) {
	const transform = useTransform(
		intensity,
		[0, 1],
		["scale(0.55, 0.45)", "scale(1, 1)"],
	);
	const core = useTransform(
		intensity,
		[0, 1],
		["scale(0.6, 0.5)", "scale(1, 1)"],
	);

	return (
		<motion.div
			style={{ transform }}
			className="relative size-full origin-bottom"
		>
			<svg viewBox="0 0 24 24" aria-hidden="true" className="size-full">
				<path
					className="fill-(--effort-color)"
					d="M12.6 0.6c.5 4.3 6.9 7.2 6.9 14.100A7.5 7.5 0 0 1 12 24a7.5 7.5 0 0 1-7.5-8.600c.3-2.3 1.6-3.8 2.7-5.4.5 1.5 1.2 2.3 2.2 2.800C9.2 8.3 9.7 4 12.6.6Z"
				/>
			</svg>
			<motion.svg
				viewBox="0 0 24 24"
				aria-hidden="true"
				style={{ transform: core }}
				className="absolute inset-0 size-full origin-bottom"
			>
				<path
					className="fill-amber-200"
					d="M12.2 13c.4 2.2 3.3 3.3 3.3 6.700A3.5 3.5 0 0 1 12 23.900a3.5 3.5 0 0 1-3.5-4.200c.3-2.5 2.9-3.7 3.7-6.700Z"
				/>
			</motion.svg>
		</motion.div>
	);
}

function EffortPickerDemo() {
	return (
		<div className="flex w-full max-w-sm flex-col gap-10 py-4">
			<Section title="Controlled, with the face in a badge">
				<Controlled />
			</Section>
			<Section title="Five levels">
				<EffortPicker label="Workout" levels={workout} defaultValue="steady" />
			</Section>
			<Section title="Your own glyph and colors">
				<EffortPicker
					label="Spice level"
					levels={spice}
					defaultValue="hot"
					glyph={(intensity) => <Flame intensity={intensity} />}
				/>
			</Section>
			<Section title="Small, without labels">
				<EffortPicker size="sm" hideLabels defaultValue="low" />
			</Section>
			<Section title="Disabled">
				<EffortPicker size="sm" disabled defaultValue="medium" />
			</Section>
		</div>
	);
}

export default EffortPickerDemo;
