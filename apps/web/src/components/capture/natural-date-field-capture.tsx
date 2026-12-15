"use client";

import NaturalDateFieldPreview from "@/registry/examples/natural-date-field-preview";

/** A fixed "now" (Tuesday 15 December 2026, 10:00 local), so every capture reads the same dates. */
const REFERENCE_DATE = new Date(2026, 11, 15, 10, 0);

/**
 * Framed for the 480x360 component card capture. The still is the preview at
 * rest: "next Tuesday 3pm" in the field with its resolved chip beneath and the
 * suggestion pills. The video types a new phrase so the chip morphs, commits
 * it, tries a suggestion, fails on an unreadable phrase, and reverts.
 */
export function NaturalDateFieldCapture() {
	return (
		<div className="flex size-full items-center justify-center px-6">
			<NaturalDateFieldPreview referenceDate={REFERENCE_DATE} />
		</div>
	);
}
