"use client";

import { useEffect, useState } from "react";

import PanZoomImagePreview from "@/registry/examples/pan-zoom-image-preview";

/**
 * Capture scene for the 480x360 component card.
 *
 * The still matches the docs preview: London at 2x, panned onto Tower Bridge.
 * Motion captures (`?motion`) start at fit, so the scripted double-click,
 * drag and reset show the whole zoom round trip.
 */
export function PanZoomImageCapture() {
	const [motion, setMotion] = useState<boolean | null>(null);

	useEffect(() => {
		setMotion(new URLSearchParams(window.location.search).has("motion"));
	}, []);

	if (motion === null) return null;
	return motion ? (
		<PanZoomImagePreview defaultZoom={1} defaultCenter={{ x: 0.5, y: 0.5 }} />
	) : (
		<PanZoomImagePreview />
	);
}
