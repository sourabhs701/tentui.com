"use client";

import {
	type DefaultEffort,
	type EffortLevel,
	EffortPicker,
	type EffortPickerProps,
} from "@/registry/components/effort-picker/effort-picker";

const levels: EffortLevel<DefaultEffort>[] = [
	{
		value: "low",
		label: "Low",
		description: "Answers right away. Good for typos.",
	},
	{
		value: "medium",
		label: "Medium",
		description: "Reads the code before it changes it.",
	},
	{
		value: "high",
		label: "High",
		description: "Plans first, then runs the tests.",
	},
	{
		value: "max",
		label: "Max",
		description: "Keeps going until every test passes.",
	},
];

/** The settings panel of a coding agent. Shared with the capture scene. */
export function AgentEffort(props: EffortPickerProps) {
	return (
		<div className="w-full max-w-80 rounded-3xl border bg-background px-3 pt-5 pb-5">
			<p className="px-2 font-medium text-base">How hard should it think?</p>
			<EffortPicker
				label="Thinking effort"
				levels={levels}
				size="lg"
				defaultValue="medium"
				className="mt-3"
				{...props}
			/>
		</div>
	);
}

function EffortPickerPreview() {
	return <AgentEffort />;
}

export default EffortPickerPreview;
