"use client";

import { PauseIcon, PlayIcon } from "lucide-react";
import { useId, useState } from "react";

import { cn } from "@/lib/utils";
import { MorphingWords } from "@/registry/components/morphing-words/morphing-words";

type ListId = "roles" | "verbs" | "phrases";
type WidthMode = "auto" | "longest";

const LISTS: Record<ListId, { lead: string; words: string[] }> = {
	roles: { lead: "Built for", words: ["designers", "developers", "teams"] },
	verbs: { lead: "Ready to", words: ["ship", "build", "iterate", "launch"] },
	phrases: {
		lead: "Made for",
		words: ["product designers", "design engineers", "small teams"],
	},
};

const LIST_OPTIONS: { value: ListId; label: string }[] = [
	{ value: "roles", label: "Roles" },
	{ value: "verbs", label: "Short" },
	{ value: "phrases", label: "Phrases" },
];

const WIDTH_OPTIONS: { value: WidthMode; label: string }[] = [
	{ value: "auto", label: "Fit word" },
	{ value: "longest", label: "Longest" },
];

const BOOLEAN_OPTIONS: { value: "on" | "off"; label: string }[] = [
	{ value: "on", label: "On" },
	{ value: "off", label: "Off" },
];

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
			<span className="font-medium text-muted-foreground text-xs">{label}</span>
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
								: "text-muted-foreground hover:text-foreground",
						)}
					>
						{option.label}
					</button>
				))}
			</div>
		</div>
	);
}

function MorphingWordsDemo() {
	const [listId, setListId] = useState<ListId>("roles");
	const [index, setIndex] = useState(0);
	const [interval, setIntervalMs] = useState(2400);
	const [loop, setLoop] = useState(true);
	const [pauseOnHover, setPauseOnHover] = useState(true);
	const [widthMode, setWidthMode] = useState<WidthMode>("auto");
	const [paused, setPaused] = useState(false);
	const intervalId = useId();

	const list = LISTS[listId];

	return (
		<div className="flex w-full max-w-lg flex-col gap-4 px-2 py-2 sm:px-0">
			<section className="flex flex-col gap-5 rounded-2xl border border-border/80 bg-card/60 p-4 shadow-xs sm:p-5">
				<div className="flex min-h-28 items-center">
					<p className="font-semibold text-3xl text-muted-foreground leading-[1.1] tracking-[-0.03em] sm:text-4xl">
						{list.lead}{" "}
						<MorphingWords
							words={list.words}
							index={index}
							onIndexChange={setIndex}
							interval={interval}
							loop={loop}
							pauseOnHover={pauseOnHover}
							paused={paused}
							minWidth={widthMode === "longest" ? "longest" : undefined}
							className={cn(
								"text-foreground",
								widthMode === "longest" &&
									"rounded-md bg-muted/60 px-1.5 shadow-[inset_0_0_0_1px_var(--color-border)]",
							)}
						/>{" "}
						with motion that lands.
					</p>
				</div>

				<div className="flex items-center justify-between gap-3">
					<div
						role="group"
						aria-label="Jump to word"
						className="flex flex-wrap items-center gap-1.5"
					>
						{list.words.map((word, wordIndex) => (
							<button
								key={word}
								type="button"
								aria-pressed={index === wordIndex}
								onClick={() => setIndex(wordIndex)}
								className={cn(
									"h-7 cursor-pointer rounded-lg border px-2.5 font-medium text-xs outline-none transition-[background-color,color,border-color,transform] duration-150 ease-out [-webkit-tap-highlight-color:transparent] focus-visible:ring-3 focus-visible:ring-ring/50 active:scale-[0.97]",
									index === wordIndex
										? "border-foreground/15 bg-foreground text-background"
										: "border-border/80 bg-background text-muted-foreground hover:bg-muted/70 hover:text-foreground",
								)}
							>
								{word}
							</button>
						))}
					</div>
					<button
						type="button"
						aria-label={paused ? "Play rotating words" : "Pause rotating words"}
						onClick={() => setPaused((value) => !value)}
						className="inline-flex size-7 shrink-0 cursor-pointer items-center justify-center rounded-lg border border-border/80 bg-background text-muted-foreground outline-none transition-[background-color,color,transform] duration-150 ease-out [-webkit-tap-highlight-color:transparent] hover:bg-muted/70 hover:text-foreground focus-visible:ring-3 focus-visible:ring-ring/50 active:scale-[0.97]"
					>
						{paused ? (
							<PlayIcon aria-hidden="true" className="size-3.5" />
						) : (
							<PauseIcon aria-hidden="true" className="size-3.5" />
						)}
					</button>
				</div>
			</section>

			<section className="flex flex-col gap-3 rounded-2xl border border-border/80 bg-card/60 p-4 shadow-xs sm:p-5">
				<Segmented
					label="Words"
					value={listId}
					options={LIST_OPTIONS}
					onChange={(next) => {
						setListId(next);
						setIndex(0);
					}}
				/>
				<Segmented
					label="Width"
					value={widthMode}
					options={WIDTH_OPTIONS}
					onChange={setWidthMode}
				/>
				<Segmented
					label="Loop"
					value={loop ? "on" : "off"}
					options={BOOLEAN_OPTIONS}
					onChange={(next) => setLoop(next === "on")}
				/>
				<Segmented
					label="Pause on hover"
					value={pauseOnHover ? "on" : "off"}
					options={BOOLEAN_OPTIONS}
					onChange={(next) => setPauseOnHover(next === "on")}
				/>
				<div className="flex items-center gap-3">
					<label
						htmlFor={intervalId}
						className="shrink-0 font-medium text-muted-foreground text-xs"
					>
						Interval
					</label>
					<input
						id={intervalId}
						type="range"
						min={1200}
						max={5000}
						step={100}
						value={interval}
						onChange={(event) => setIntervalMs(Number(event.target.value))}
						className="h-1 w-full cursor-pointer accent-foreground"
					/>
					<output
						htmlFor={intervalId}
						className="w-14 shrink-0 text-right font-mono text-muted-foreground text-xs tabular-nums"
					>
						{(interval / 1000).toFixed(1)} s
					</output>
				</div>
			</section>
		</div>
	);
}

export default MorphingWordsDemo;
