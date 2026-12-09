"use client";

import TimelineRailPreview from "@/registry/examples/timeline-rail-preview";

/**
 * Capture scene for the 480x360 component card.
 *
 * The preview is its own changelog card with an inner scroller. At rest the
 * reading line sits low enough that the spine is filled to the third event,
 * so the still shows read, current, and upcoming nodes at once. The video
 * scenario scrolls the card down to the last event and back up, so the clip
 * starts and ends on the same frame.
 */
export function TimelineRailCapture() {
	return (
		<div className="flex w-[360px] justify-center">
			<TimelineRailPreview />
		</div>
	);
}
