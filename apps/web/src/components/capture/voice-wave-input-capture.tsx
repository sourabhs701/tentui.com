"use client";

import { useEffect, useRef, useState } from "react";

import {
	createSimulatedVoiceStream,
	VoiceWaveInput,
} from "@/registry/components/voice-wave-input/voice-wave-input";

/** Ms of speech before the still is taken, so the wave has filled in. */
const STILL_SETTLE = 1600;

const TRANSCRIPTS = ["with outdoor seating", "open after 9 pm"];

// The still exporter emulates reduced motion to freeze animations, but this
// component swaps its wave for a level meter under reduced motion. The card
// should show the wave, so this capture route alone reports no preference.
if (
	typeof window !== "undefined" &&
	window.location.pathname.startsWith("/capture/voice-wave-input/")
) {
	const matchMedia = window.matchMedia.bind(window);
	window.matchMedia = (query: string) =>
		matchMedia(query.includes("prefers-reduced-motion") ? "not all" : query);
}

/**
 * Deterministic 4:3 capture scene for the /components index card. The still shows the field mid-recording:
 * typed text, the wave growing under the caret, and the mic pressed. The video scenario lets this recording
 * land as a chip, records a second one, cancels a third by sliding away, and clears the chips again.
 */
export function VoiceWaveInputCapture() {
	const [value, setValue] = useState("Find a quiet café");
	const ref = useRef<HTMLDivElement>(null);
	const turn = useRef(0);

	useEffect(() => {
		const root = ref.current;
		if (!root) return;
		// A no-op animation the capture stage waits for before it's ready.
		root.animate([{ opacity: 1 }, { opacity: 1 }], {
			duration: STILL_SETTLE,
		});
		// Press the mic as a mouse would (pointer id 1). The video's cursor rests
		// on the mic, and its first release lands this recording.
		const timer = window.setTimeout(() => {
			const mic = root.querySelector<HTMLElement>(
				'[data-slot="voice-wave-input-mic"]',
			);
			if (!mic) return;
			const rect = mic.getBoundingClientRect();
			mic.dispatchEvent(
				new PointerEvent("pointerdown", {
					bubbles: true,
					cancelable: true,
					pointerId: 1,
					pointerType: "mouse",
					isPrimary: true,
					button: 0,
					buttons: 1,
					clientX: rect.left + rect.width / 2,
					clientY: rect.top + rect.height / 2,
				}),
			);
		}, 100);
		return () => window.clearTimeout(timer);
	}, []);

	return (
		<div ref={ref} className="w-[22rem]">
			<VoiceWaveInput
				label="Search places"
				placeholder="Search places"
				value={value}
				onValueChange={setValue}
				haptics={false}
				getStream={async () => createSimulatedVoiceStream(11)}
				onTranscript={async () => {
					await new Promise((resolve) => window.setTimeout(resolve, 600));
					const text = TRANSCRIPTS[turn.current % TRANSCRIPTS.length] ?? "";
					turn.current += 1;
					return text;
				}}
			/>
		</div>
	);
}
