"use client";

import { useEffect, useState } from "react";

import AvatarStackPreview from "@/registry/examples/avatar-stack-preview";

/**
 * Capture scene for the 480x360 component card.
 *
 * The still pins the middle avatar open, so the stack is fanned out with that
 * face lifted and its name showing. Motion captures (`?motion`) start
 * collapsed, and the scripted cursor hovers in and sweeps across the row.
 */
export function AvatarStackCapture() {
	const [motion, setMotion] = useState<boolean | null>(null);

	useEffect(() => {
		setMotion(new URLSearchParams(window.location.search).has("motion"));
	}, []);

	if (motion === null) return null;
	if (motion) return <AvatarStackPreview />;

	// Fanned around the third face, the row reaches 19px further right than
	// left at the `md` size; the nudge recentres it in the frame.
	return (
		<div className="-translate-x-[9.5px]">
			<AvatarStackPreview activeIndex={2} />
		</div>
	);
}
