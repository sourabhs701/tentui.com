"use client";

import { useEffect, useRef, useState } from "react";

import { cn } from "@/lib/utils";
import {
	formatWaveformTime,
	WaveformPlayer,
	type WaveformPlayerSpeed,
} from "@/registry/components/waveform-player/waveform-player";

const SAMPLE_RATE = 16_000;

type ClipKey = "voice" | "podcast";
type StateKey = "ready" | "loading" | "error";

/** Two synthesized clips: a short voice note and a longer two-voice podcast. */
const CLIPS: Record<
	ClipKey,
	{
		label: string;
		title: string;
		meta: string;
		duration: number;
		pitch: number;
		rate: number;
	}
> = {
	voice: {
		label: "Voice note",
		title: "Voice note",
		meta: "Maya · 0:14",
		duration: 14,
		pitch: 150,
		rate: 9.5,
	},
	podcast: {
		label: "Podcast clip",
		title: "Ep. 42 · Designing for motion",
		meta: "Tent Talk · 1:05",
		duration: 65,
		pitch: 115,
		rate: 7.5,
	},
};

/** A file that is not audio, so the browser reports a decode error. */
const BROKEN_SRC = "data:audio/mpeg;base64,AAAAAAAAAAAA";

function noise(i: number) {
	const x = Math.sin(i * 12.9898) * 43_758.5453;
	return (x - Math.floor(x)) * 2 - 1;
}

function envelope(t: number, rate: number) {
	const phrase = 0.5 + 0.5 * Math.sin(t * 0.9 + 1.2);
	const syllable = Math.max(0, Math.sin(t * rate) * Math.sin(t * 2.3 + 0.4));
	const pause = t % 3.4 > 2.9 ? 0.05 : 1;
	return Math.min(1, (0.15 + 0.85 * syllable ** 0.6) * phrase * pause);
}

/** Encodes a synthesized speech-like clip as a 16-bit mono WAV object URL. */
function createClipUrl({ duration, pitch, rate }: (typeof CLIPS)[ClipKey]) {
	const length = SAMPLE_RATE * duration;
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
		const t = i / SAMPLE_RATE;
		// Speakers trade turns every eight seconds in the longer clip.
		const turn = Math.floor(t / 8) % 2 === 1 ? 1.35 : 1;
		const f = pitch * turn + 30 * Math.sin(t * 1.7);
		const voiced =
			Math.sin(2 * Math.PI * f * t) * 0.6 +
			Math.sin(4 * Math.PI * f * t) * 0.25 +
			Math.sin(6 * Math.PI * f * t) * 0.1;
		const value = (voiced + noise(i) * 0.12) * envelope(t, rate * turn) * 0.5;
		view.setInt16(44 + i * 2, Math.max(-1, Math.min(1, value)) * 0x7fff, true);
	}
	return URL.createObjectURL(new Blob([view], { type: "audio/wav" }));
}

function Segmented<T extends string>({
	label,
	options,
	value,
	onChange,
}: {
	label: string;
	options: { value: T; label: string }[];
	value: T;
	onChange: (value: T) => void;
}) {
	return (
		<div
			role="group"
			aria-label={label}
			className="inline-flex w-fit items-center gap-0.5 rounded-lg bg-muted/70 p-0.5 dark:bg-muted/50"
		>
			{options.map((option) => {
				const active = option.value === value;
				return (
					<button
						key={option.value}
						type="button"
						aria-pressed={active}
						data-slot={`waveform-demo-${option.value}`}
						onClick={() => onChange(option.value)}
						className={cn(
							"h-7 cursor-pointer rounded-md px-2.5 font-medium text-xs transition-[background-color,color,scale,box-shadow] duration-150 ease-[cubic-bezier(0.23,1,0.32,1)] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring/60 active:scale-[0.97] motion-reduce:transition-none motion-reduce:active:scale-100",
							active
								? "bg-background text-foreground shadow-[0_1px_2px_rgba(0,0,0,0.08)] dark:bg-card dark:shadow-[0_1px_2px_rgba(0,0,0,0.35)]"
								: "text-muted-foreground hover:text-foreground",
						)}
					>
						{option.label}
					</button>
				);
			})}
		</div>
	);
}

function WaveformPlayerDemo() {
	const [clipKey, setClipKey] = useState<ClipKey>("voice");
	const [state, setState] = useState<StateKey>("ready");
	const [urls, setUrls] = useState<Partial<Record<ClipKey, string>>>({});

	// Controlled: the demo owns the playhead, play state, and speed.
	const [time, setTime] = useState(0);
	const [playing, setPlaying] = useState(false);
	const [speed, setSpeed] = useState<WaveformPlayerSpeed>(1);
	const [lastSeek, setLastSeek] = useState<number | null>(null);

	const clip = CLIPS[clipKey];
	const url = urls[clipKey];

	useEffect(() => {
		if (url) return;
		setUrls((current) => ({ ...current, [clipKey]: createClipUrl(clip) }));
	}, [clipKey, clip, url]);

	// Revoke every generated clip on unmount.
	const urlsRef = useRef(urls);
	useEffect(() => {
		urlsRef.current = urls;
	});
	useEffect(
		() => () => {
			for (const value of Object.values(urlsRef.current)) {
				if (value) URL.revokeObjectURL(value);
			}
		},
		[],
	);

	const reset = () => {
		setTime(0);
		setPlaying(false);
		setLastSeek(null);
	};

	const src = state === "error" ? BROKEN_SRC : url;

	return (
		<div className="flex w-full max-w-md flex-col gap-5 px-4">
			<div className="flex flex-wrap items-center justify-between gap-2">
				<Segmented
					label="Clip"
					value={clipKey}
					onChange={(next) => {
						setClipKey(next);
						reset();
					}}
					options={[
						{ value: "voice", label: CLIPS.voice.label },
						{ value: "podcast", label: CLIPS.podcast.label },
					]}
				/>
				<Segmented
					label="State"
					value={state}
					onChange={(next) => {
						setState(next);
						reset();
					}}
					options={[
						{ value: "ready", label: "Ready" },
						{ value: "loading", label: "Loading" },
						{ value: "error", label: "Error" },
					]}
				/>
			</div>

			<div className="flex flex-col gap-2">
				<div className="flex items-baseline justify-between gap-3 px-1">
					<span className="truncate font-medium text-foreground text-sm">
						{clip.title}
					</span>
					<span className="shrink-0 text-muted-foreground text-xs">
						{clip.meta}
					</span>
				</div>
				<WaveformPlayer
					// Peaks are decoded from the generated audio itself.
					src={src}
					loading={state === "loading" || !url}
					duration={clip.duration}
					currentTime={time}
					onTimeUpdate={setTime}
					onSeek={(next) => {
						setTime(next);
						setLastSeek(next);
					}}
					playing={playing}
					onPlayingChange={setPlaying}
					speed={speed}
					onSpeedChange={setSpeed}
					label={`Seek ${clip.title}`}
				/>
			</div>

			<dl className="grid grid-cols-3 gap-2 text-xs">
				{[
					["Position", formatWaveformTime(time)],
					["State", playing ? "Playing" : "Paused"],
					["Last seek", lastSeek === null ? "—" : formatWaveformTime(lastSeek)],
				].map(([term, value]) => (
					<div
						key={term}
						className="flex flex-col gap-0.5 rounded-lg bg-muted/50 px-2.5 py-2"
					>
						<dt className="text-muted-foreground">{term}</dt>
						<dd className="font-medium text-foreground tabular-nums">
							{value}
						</dd>
					</div>
				))}
			</dl>
		</div>
	);
}

export default WaveformPlayerDemo;
