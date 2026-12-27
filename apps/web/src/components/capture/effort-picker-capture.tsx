"use client";

import { AgentEffort } from "@/registry/examples/effort-picker-preview";

/** Deterministic 4:3 capture scene for the /components index card. */
export function EffortPickerCapture() {
	return (
		<div className="w-80">
			<AgentEffort sound={false} haptics={false} />
		</div>
	);
}
