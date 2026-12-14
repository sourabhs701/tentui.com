"use client";

import { MotionConfig } from "motion/react";
import { type FormEvent, useRef, useState } from "react";

import { cn } from "@/lib/utils";
import {
	createSimulatedVoiceStream,
	VoiceWaveInput,
	type VoiceWaveInputMode,
} from "@/registry/components/voice-wave-input/voice-wave-input";

type Source = "simulated" | "microphone" | "denied";

const MODE_OPTIONS: { value: VoiceWaveInputMode; label: string }[] = [
	{ value: "hold", label: "Hold" },
	{ value: "toggle", label: "Toggle" },
];

const SOURCE_OPTIONS: { value: Source; label: string }[] = [
	{ value: "simulated", label: "Simulated voice" },
	{ value: "microphone", label: "Microphone" },
	{ value: "denied", label: "Permission denied" },
];

const TRANSCRIPTS = [
	"Summarise this week's support tickets",
	"grouped by product area",
	"and flag anything urgent",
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

function Segmented<T extends string>({
	label,
	value,
	options,
	onChange,
}: {
	label: string;
	value: T;
	options: { value: T; label: string }[];
	onChange: (value: T) => void;
}) {
	return (
		<div
			role="group"
			aria-label={label}
			className="inline-flex items-center rounded-full border border-border/80 bg-muted/40 p-0.5"
		>
			{options.map((option) => (
				<button
					key={option.value}
					type="button"
					aria-pressed={value === option.value}
					onClick={() => onChange(option.value)}
					className={cn(
						"cursor-pointer rounded-full px-2.5 py-1 font-medium text-[11.5px] outline-none transition-[background-color,color] duration-150 [-webkit-tap-highlight-color:transparent] focus-visible:ring-2 focus-visible:ring-ring/60",
						value === option.value
							? "bg-background text-foreground shadow-xs"
							: "text-muted-foreground [@media(hover:hover)_and_(pointer:fine)]:hover:text-foreground",
					)}
				>
					{option.label}
				</button>
			))}
		</div>
	);
}

function Toggle({
	pressed,
	onPressedChange,
	children,
}: {
	pressed: boolean;
	onPressedChange: (pressed: boolean) => void;
	children: string;
}) {
	return (
		<button
			type="button"
			aria-pressed={pressed}
			onClick={() => onPressedChange(!pressed)}
			className={cn(
				"cursor-pointer rounded-full border border-border/80 px-2.5 py-1 font-medium text-[11.5px] outline-none transition-[background-color,color] duration-150 [-webkit-tap-highlight-color:transparent] focus-visible:ring-2 focus-visible:ring-ring/60",
				pressed
					? "bg-foreground text-background"
					: "bg-muted/40 text-muted-foreground [@media(hover:hover)_and_(pointer:fine)]:hover:text-foreground",
			)}
		>
			{children}
		</button>
	);
}

function VoiceWaveInputDemo() {
	const [mode, setMode] = useState<VoiceWaveInputMode>("hold");
	const [source, setSource] = useState<Source>("simulated");
	const [transcripts, setTranscripts] = useState(true);
	const [reduceMotion, setReduceMotion] = useState(false);
	const [disabled, setDisabled] = useState(false);
	const [value, setValue] = useState("");
	const [submitted, setSubmitted] = useState("");
	const turn = useRef(0);

	const getStream = async () => {
		if (source === "simulated")
			return createSimulatedVoiceStream(turn.current + 3);
		if (source === "denied") {
			throw new DOMException("Permission denied", "NotAllowedError");
		}
		return navigator.mediaDevices.getUserMedia({ audio: true });
	};

	const onSubmit = (event: FormEvent<HTMLFormElement>) => {
		event.preventDefault();
		const data = new FormData(event.currentTarget);
		setSubmitted(String(data.get("query") ?? ""));
		setValue("");
	};

	return (
		<MotionConfig reducedMotion={reduceMotion ? "always" : "user"}>
			<div className="flex w-full max-w-lg flex-col gap-4 px-2 py-2 sm:px-0">
				<section className="flex flex-col gap-5 rounded-2xl border border-border/80 bg-card/60 p-4 shadow-xs sm:p-5">
					<div className="flex flex-wrap items-center gap-2">
						<Segmented
							label="Mode"
							value={mode}
							options={MODE_OPTIONS}
							onChange={setMode}
						/>
						<Segmented
							label="Audio source"
							value={source}
							options={SOURCE_OPTIONS}
							onChange={setSource}
						/>
					</div>
					<div className="flex flex-wrap items-center gap-2">
						<Toggle pressed={transcripts} onPressedChange={setTranscripts}>
							Simulated transcript
						</Toggle>
						<Toggle pressed={disabled} onPressedChange={setDisabled}>
							Disabled
						</Toggle>
						<Toggle pressed={reduceMotion} onPressedChange={setReduceMotion}>
							Reduced motion
						</Toggle>
					</div>

					<form onSubmit={onSubmit} className="flex flex-col gap-3 pt-2">
						<VoiceWaveInput
							key={`${mode}-${source}`}
							name="query"
							label="Ask the assistant"
							placeholder="Ask the assistant"
							mode={mode}
							disabled={disabled}
							value={value}
							onValueChange={setValue}
							getStream={getStream}
							onTranscript={async (audio, { signal, durationMs }) => {
								await wait(500 + Math.min(durationMs, 3000) / 6, signal);
								if (!transcripts) return "";
								const text =
									TRANSCRIPTS[turn.current % TRANSCRIPTS.length] ?? "";
								turn.current += 1;
								return audio.size ? text : "";
							}}
						/>
						<div className="flex items-center justify-between gap-3 px-1">
							<p className="min-w-0 truncate font-mono text-[11px] text-muted-foreground">
								{submitted ? `submitted: "${submitted}"` : `value: "${value}"`}
							</p>
							<button
								type="submit"
								disabled={!value}
								className="shrink-0 cursor-pointer rounded-full bg-foreground px-3 py-1.5 font-medium text-[12px] text-background outline-none transition-opacity duration-150 focus-visible:ring-2 focus-visible:ring-ring/60 disabled:cursor-not-allowed disabled:opacity-40"
							>
								Send
							</button>
						</div>
					</form>
				</section>
				<p className="text-center text-[11.5px] text-muted-foreground">
					Transcripts here are canned. Connect your speech-to-text API in{" "}
					<code className="font-mono">onTranscript</code>.
				</p>
			</div>
		</MotionConfig>
	);
}

export default VoiceWaveInputDemo;
