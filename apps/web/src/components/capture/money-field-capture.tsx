"use client";

import MoneyFieldPreview from "@/registry/examples/money-field-preview";

/**
 * Framed for the 480x360 component card capture.
 * The still is the preview at rest: the amount centered with its euro suffix,
 * the range hint, and the top-up chips. Motion captures drive the same
 * preview: top-ups roll the changed digits, then typing regroups the amount
 * and slides the suffix to fit.
 */
export function MoneyFieldCapture() {
	return (
		<div className="flex size-full items-center justify-center px-6">
			<MoneyFieldPreview />
		</div>
	);
}
