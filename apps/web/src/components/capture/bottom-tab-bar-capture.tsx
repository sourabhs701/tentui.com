"use client";

import { useEffect, useState } from "react";

import BottomTabBarPreview from "@/registry/examples/bottom-tab-bar-preview";

/**
 * Freezes the live indicator a little past halfway from Home to Discover,
 * stretched as it is at peak speed, with Discover already active.
 */
const STILL_STYLES = `
[data-capture-still] [data-slot="bottom-tab-bar-track"] { transform: translateX(52%) !important; }
[data-capture-still] [data-slot="bottom-tab-bar-indicator"] { transform: scale(1.24, 0.93) !important; }
`;

/**
 * Capture scene for the 480x360 component card.
 *
 * The still shows the phone card mid-switch: Discover just pressed and the
 * pill stretched between Home and Discover. Motion captures (`?motion`)
 * render the live preview and the scripted cursor taps across the tabs.
 */
export function BottomTabBarCapture() {
	const [motion, setMotion] = useState<boolean | null>(null);

	useEffect(() => {
		setMotion(new URLSearchParams(window.location.search).has("motion"));
	}, []);

	if (motion === null) return null;
	if (motion) return <BottomTabBarPreview />;

	return (
		<div data-capture-still="">
			<style>{STILL_STYLES}</style>
			<BottomTabBarPreview defaultValue="discover" />
		</div>
	);
}
