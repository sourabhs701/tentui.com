"use client";

import StepProgressPreview from "@/registry/examples/step-progress-preview";

/**
 * Capture scene for the 480x360 component card.
 *
 * Frames the preview as a small checkout card so the rail reads as part of a
 * real flow. The still rests on "Payment" with two steps complete; the video
 * scenario drives the preview's own Continue and Back buttons and clicks a
 * completed step, so it starts and ends on the same frame.
 */
export function StepProgressCapture() {
	return (
		<div className="w-[340px] rounded-2xl border border-border/80 bg-card px-3 pt-5 pb-4 shadow-xs">
			<div className="mb-6 flex flex-col gap-0.5 px-2">
				<p className="font-semibold text-foreground text-sm">Checkout</p>
				<p className="text-muted-foreground text-xs">
					Four quick steps to start your plan.
				</p>
			</div>
			<StepProgressPreview />
		</div>
	);
}
