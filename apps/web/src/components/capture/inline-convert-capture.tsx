"use client";

import { useRef, useState } from "react";

import InlineConvertPreview from "@/registry/examples/inline-convert-preview";

/**
 * Framed for the 480x360 component card capture. The still is the preview
 * focused with the caret after "21.1 km": the quantity tinted and "≈ 13.1 mi"
 * waiting after it with its Tab key. The video presses Tab (the value flies
 * into place), types a duration, picks its other reading with ↓ and accepts
 * it, then resets to the opening frame.
 */
export function InlineConvertCapture() {
	const [round, setRound] = useState(0);
	const accepted = useRef(0);

	return (
		<div className="flex size-full items-center justify-center px-6">
			<InlineConvertPreview
				key={round}
				autoFocus
				timeZone="Asia/Kolkata"
				onConvert={() => {
					accepted.current += 1;
					if (accepted.current % 2 !== 0) return;
					// Loop the video: back to the opening frame after the second swap.
					window.setTimeout(() => setRound((value) => value + 1), 1400);
				}}
			/>
		</div>
	);
}
