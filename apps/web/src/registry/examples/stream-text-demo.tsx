"use client";

import { PlayIcon, RepeatIcon } from "lucide-react";
import { useCallback, useEffect, useId, useRef, useState } from "react";

import { cn } from "@/lib/utils";
import {
	StreamText,
	type StreamTextGranularity,
} from "@/registry/components/stream-text/stream-text";

const SAMPLES = [
	`## Release 2.4 is out

We rebuilt the sync engine, so **edits from every device land within 80 ms**. Three things changed:

1. Offline edits merge on reconnect, with no *last write wins*
2. Large files upload in parallel chunks
3. The \`sync\` CLI reports conflicts instead of skipping them

| Plan | Devices | History |
| --- | :---: | ---: |
| Free | 2 | 7 days |
| Pro | Unlimited | 1 year |

Read the full notes in the [changelog](https://tentui.com).`,
	`To retry a failed request with backoff, wrap \`fetch\` in a small helper:

\`\`\`ts
async function retry(url: string, attempts = 3) {
  for (let i = 0; i < attempts; i++) {
    const res = await fetch(url);
    if (res.ok) return res;
    await new Promise((r) => setTimeout(r, 2 ** i * 250));
  }
  throw new Error("Out of retries");
}
\`\`\`

> Keep \`attempts\` low for user-facing calls; a spinner that waits 8 s feels broken.

The delays double each time: **250 ms**, then 500 ms, then 1 s.`,
];

type Mode = "steady" | "burst";

/** Mulberry32: a deterministic PRNG, so every replay chunks the same way. */
function random(seed: number) {
	let state = seed;
	return () => {
		state = (state + 0x6d2b79f5) | 0;
		let value = Math.imul(state ^ (state >>> 15), 1 | state);
		value ^= value + Math.imul(value ^ (value >>> 7), 61 | value);
		return ((value ^ (value >>> 14)) >>> 0) / 4294967296;
	};
}

/**
 * Plays a sample like a model would send it. Steady mode sends 1-4 words
 * every 40-120 ms; burst mode holds back and dumps ~35 words at a time, which
 * is where StreamText's queue keeps the reveal rate even.
 */
function useFakeStream(mode: Mode) {
	const [sample, setSample] = useState(0);
	const [text, setText] = useState("");
	const [done, setDone] = useState(false);
	const [run, setRun] = useState(0);
	const timerRef = useRef(0);

	const start = useCallback((nextSample: number) => {
		setSample(nextSample);
		setText("");
		setDone(false);
		setRun((current) => current + 1);
	}, []);

	useEffect(() => {
		if (run === 0) return;
		const words = SAMPLES[sample]?.match(/\s*\S+/g) ?? [];
		const next = random(run * 31 + sample);
		let index = 0;
		const push = () => {
			const size =
				mode === "burst"
					? 30 + Math.floor(next() * 12)
					: 1 + Math.floor(next() * 4);
			index = Math.min(words.length, index + size);
			setText(words.slice(0, index).join(""));
			if (index >= words.length) {
				setDone(true);
				return;
			}
			const delay = mode === "burst" ? 900 + next() * 300 : 40 + next() * 80;
			timerRef.current = window.setTimeout(push, delay);
		};
		timerRef.current = window.setTimeout(push, 250);
		return () => window.clearTimeout(timerRef.current);
	}, [run, sample, mode]);

	return { text, done, sample, run, start };
}

const segmentClass = (active: boolean) =>
	cn(
		"h-7 cursor-pointer rounded-md px-2.5 font-medium text-xs outline-none transition-[background-color,color,scale] duration-150 ease-out [-webkit-tap-highlight-color:transparent] focus-visible:ring-3 focus-visible:ring-ring/50 active:scale-[0.97] motion-reduce:transition-none motion-reduce:active:scale-100",
		active
			? "bg-background text-foreground shadow-xs ring-1 ring-foreground/[0.06] dark:bg-foreground/[0.12] dark:shadow-none dark:ring-foreground/[0.1]"
			: "text-muted-foreground hover:text-foreground",
	);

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
		<div className="flex items-center justify-between gap-3">
			<span className="text-muted-foreground text-xs">{label}</span>
			<div
				role="group"
				aria-label={label}
				className="flex gap-0.5 rounded-lg bg-muted/70 p-0.5 ring-1 ring-foreground/[0.05]"
			>
				{options.map((option) => (
					<button
						key={option.value}
						type="button"
						aria-pressed={value === option.value}
						onClick={() => onChange(option.value)}
						className={segmentClass(value === option.value)}
					>
						{option.label}
					</button>
				))}
			</div>
		</div>
	);
}

function StreamTextDemo() {
	const [speed, setSpeed] = useState(60);
	const [granularity, setGranularity] = useState<StreamTextGranularity>("word");
	const [cursor, setCursor] = useState("on");
	const [mode, setMode] = useState<Mode>("steady");
	const [revealed, setRevealed] = useState(false);
	const stream = useFakeStream(mode);
	const speedId = useId();

	const { start } = stream;
	const restart = useCallback(
		(sample: number) => {
			setRevealed(false);
			start(sample);
		},
		[start],
	);
	// Start the first run once the demo has mounted.
	useEffect(() => restart(0), [restart]);

	const status = !stream.done
		? "Streaming"
		: revealed
			? "Done"
			: "Received, revealing";

	return (
		<div className="flex w-full max-w-xl flex-col gap-4 px-2 py-2 sm:px-0">
			<section className="rounded-2xl border border-border/80 bg-card/60 shadow-xs">
				<div className="flex flex-wrap items-center justify-between gap-2 border-border/60 border-b px-4 py-3 sm:px-5">
					<div className="flex items-center gap-2 text-muted-foreground text-xs">
						<span
							aria-hidden="true"
							className={cn(
								"size-1.5 rounded-full transition-colors duration-200",
								status === "Done" ? "bg-emerald-500" : "bg-sky-500",
							)}
						/>
						<span className="tabular-nums">
							{status} · {stream.text.length} chars received
						</span>
					</div>
					<div className="flex gap-1.5">
						<button
							type="button"
							onClick={() => restart(stream.sample)}
							className="inline-flex h-7 cursor-pointer items-center gap-1.5 rounded-lg bg-foreground px-2.5 font-medium text-background text-xs outline-none transition-[opacity,scale] duration-150 ease-out [-webkit-tap-highlight-color:transparent] hover:opacity-90 focus-visible:ring-3 focus-visible:ring-ring/50 active:scale-[0.97] motion-reduce:transition-none motion-reduce:active:scale-100"
						>
							<PlayIcon aria-hidden="true" className="size-3" />
							Stream
						</button>
						<button
							type="button"
							onClick={() => restart((stream.sample + 1) % SAMPLES.length)}
							className="inline-flex h-7 cursor-pointer items-center gap-1.5 rounded-lg border border-border/80 bg-background px-2.5 font-medium text-muted-foreground text-xs outline-none transition-[background-color,color,scale] duration-150 ease-out [-webkit-tap-highlight-color:transparent] hover:bg-muted/70 hover:text-foreground focus-visible:ring-3 focus-visible:ring-ring/50 active:scale-[0.97] motion-reduce:transition-none motion-reduce:active:scale-100"
						>
							<RepeatIcon aria-hidden="true" className="size-3" />
							Replace
						</button>
					</div>
				</div>
				<div className="px-4 py-4 sm:px-5">
					<StreamText
						text={stream.text}
						done={stream.done}
						speed={speed}
						granularity={granularity}
						cursor={cursor === "on"}
						className="min-h-[28rem] sm:min-h-[24rem]"
						onComplete={() => setRevealed(true)}
					/>
				</div>
			</section>

			<section className="flex flex-col gap-3.5 rounded-2xl border border-border/80 bg-card/60 p-4 shadow-xs sm:p-5">
				<div className="flex items-center justify-between gap-3">
					<label htmlFor={speedId} className="text-muted-foreground text-xs">
						Speed
					</label>
					<div className="flex items-center gap-3">
						<input
							id={speedId}
							type="range"
							min={10}
							max={240}
							step={10}
							value={speed}
							onChange={(event) => setSpeed(Number(event.target.value))}
							aria-valuetext={`${speed} tokens per second`}
							className="w-32 cursor-pointer accent-foreground sm:w-44"
						/>
						<span className="w-16 text-right font-mono text-[11px] text-muted-foreground tabular-nums">
							{speed} tok/s
						</span>
					</div>
				</div>
				<Segmented
					label="Granularity"
					value={granularity}
					onChange={setGranularity}
					options={[
						{ value: "word", label: "Word" },
						{ value: "character", label: "Character" },
					]}
				/>
				<Segmented
					label="Arrives as"
					value={mode}
					onChange={(next) => {
						setMode(next);
						restart(stream.sample);
					}}
					options={[
						{ value: "steady", label: "Steady" },
						{ value: "burst", label: "Bursts" },
					]}
				/>
				<Segmented
					label="Cursor"
					value={cursor}
					onChange={setCursor}
					options={[
						{ value: "on", label: "On" },
						{ value: "off", label: "Off" },
					]}
				/>
			</section>
		</div>
	);
}

export default StreamTextDemo;
