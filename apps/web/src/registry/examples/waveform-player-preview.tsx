"use client";

import { useEffect, useState } from "react";

import { WaveformPlayer } from "@/registry/components/waveform-player/waveform-player";

const SAMPLE_RATE = 16_000;
const DURATION = 14;
const PEAK_COUNT = 160;

/** Deterministic noise so the clip and its peaks match on server and client. */
function noise(i: number) {
	const x = Math.sin(i * 12.9898) * 43_758.5453;
	return (x - Math.floor(x)) * 2 - 1;
}

/** Syllable-like loudness: bursts of speech separated by short pauses. */
function envelope(t: number) {
	const phrase = 0.5 + 0.5 * Math.sin(t * 0.9 + 1.2);
	const syllable = Math.max(0, Math.sin(t * 9.5) * Math.sin(t * 2.3 + 0.4));
	const pause = t % 3.4 > 2.9 ? 0.05 : 1;
	return Math.min(1, (0.15 + 0.85 * syllable ** 0.6) * phrase * pause);
}

function sample(t: number, i: number) {
	const pitch = 150 + 30 * Math.sin(t * 1.7);
	const voiced =
		Math.sin(2 * Math.PI * pitch * t) * 0.6 +
		Math.sin(4 * Math.PI * pitch * t) * 0.25 +
		Math.sin(6 * Math.PI * pitch * t) * 0.1;
	return (voiced + noise(i) * 0.12) * envelope(t) * 0.5;
}

/** Peaks straight from the envelope, so the waveform renders before audio loads. */
const PEAKS = Array.from({ length: PEAK_COUNT }, (_, i) =>
	envelope(((i + 0.5) / PEAK_COUNT) * DURATION),
);

/** Encodes the synthesized voice note as a 16-bit mono WAV object URL. */
function createClipUrl() {
	const length = SAMPLE_RATE * DURATION;
	const view = new DataView(new ArrayBuffer(44 + length * 2));
	const write = (offset: number, text: string) => {
		for (let i = 0; i < text.length; i++) {
			view.setUint8(offset + i, text.charCodeAt(i));
		}
	};
	write(0, "RIFF");
	view.setUint32(4, 36 + length * 2, true);
	write(8, "WAVEfmt ");
	view.setUint32(16, 16, true);
	view.setUint16(20, 1, true);
	view.setUint16(22, 1, true);
	view.setUint32(24, SAMPLE_RATE, true);
	view.setUint32(28, SAMPLE_RATE * 2, true);
	view.setUint16(32, 2, true);
	view.setUint16(34, 16, true);
	write(36, "data");
	view.setUint32(40, length * 2, true);
	for (let i = 0; i < length; i++) {
		const value = Math.max(-1, Math.min(1, sample(i / SAMPLE_RATE, i)));
		view.setInt16(44 + i * 2, value * 0x7fff, true);
	}
	return URL.createObjectURL(new Blob([view], { type: "audio/wav" }));
}

function WaveformPlayerPreview() {
	const [src, setSrc] = useState<string>();

	useEffect(() => {
		const url = createClipUrl();
		setSrc(url);
		return () => URL.revokeObjectURL(url);
	}, []);

	return (
		<div className="flex w-full max-w-sm flex-col gap-2 px-4">
			<div className="flex items-baseline justify-between px-1">
				<span className="font-medium text-foreground text-sm">Voice note</span>
				<span className="text-muted-foreground text-xs">Maya · 2m ago</span>
			</div>
			<WaveformPlayer
				src={src}
				peaks={PEAKS}
				duration={DURATION}
				defaultCurrentTime={DURATION / 2}
				label="Seek voice note"
			/>
		</div>
	);
}

export default WaveformPlayerPreview;
