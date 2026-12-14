"use client";

import { useRef, useState } from "react";

import {
	createSimulatedVoiceStream,
	VoiceWaveInput,
} from "@/registry/components/voice-wave-input/voice-wave-input";

const TRANSCRIPTS = [
	"Find a quiet café near the office",
	"with outdoor seating",
	"that's open after 9 pm",
];

function wait(ms: number, signal: AbortSignal) {
	return new Promise<void>((resolve, reject) => {
		const timer = window.setTimeout(resolve, ms);
		signal.addEventListener("abort", () => {
			window.clearTimeout(timer);
			reject(signal.reason);
		});
	});
}

function VoiceWaveInputPreview() {
	const [value, setValue] = useState("");
	const turn = useRef(0);

	return (
		<div className="flex w-full max-w-[22rem] flex-col gap-3">
			<VoiceWaveInput
				label="Search places"
				placeholder="Search places"
				value={value}
				onValueChange={setValue}
				// A silent, speech-shaped signal stands in for the microphone here.
				getStream={async () => createSimulatedVoiceStream()}
				onTranscript={async (_audio, { signal }) => {
					await wait(650, signal);
					const text = TRANSCRIPTS[turn.current % TRANSCRIPTS.length] ?? "";
					turn.current += 1;
					return text;
				}}
			/>
		</div>
	);
}

export default VoiceWaveInputPreview;
