"use client";

import { PlayIcon, RotateCwIcon, Undo2Icon } from "lucide-react";
import { useState } from "react";

import { cn } from "@/lib/utils";
import {
	HighlightInk,
	type HighlightInkTrigger,
} from "@/registry/components/highlight-ink/highlight-ink";

const TRIGGERS: { value: HighlightInkTrigger; label: string }[] = [
	{ value: "inView", label: "In view" },
	{ value: "hover", label: "Hover" },
	{ value: "manual", label: "Manual" },
];

const INKS = [
	{ name: "Yellow", value: "var(--color-yellow-300)" },
	{ name: "Pink", value: "var(--color-pink-300)" },
	{ name: "Sky", value: "var(--color-sky-300)" },
	{ name: "Lime", value: "var(--color-lime-300)" },
	{ name: "Violet", value: "var(--color-violet-300)" },
] as const;

const CONTROL_BUTTON =
	"inline-flex h-7 shrink-0 cursor-pointer items-center gap-1.5 rounded-lg border border-border/80 bg-background px-2.5 font-medium text-muted-foreground text-xs outline-none transition-[background-color,color,scale] duration-150 ease-out [-webkit-tap-highlight-color:transparent] hover:bg-muted/70 hover:text-foreground focus-visible:ring-3 focus-visible:ring-ring/50 active:scale-[0.97] disabled:pointer-events-none disabled:opacity-50 motion-reduce:transition-none motion-reduce:active:scale-100";

function HighlightInkDemo() {
	const [trigger, setTrigger] = useState<HighlightInkTrigger>("inView");
	const [ink, setInk] = useState<(typeof INKS)[number]>(INKS[0]);
	const [repeat, setRepeat] = useState(false);
	const [active, setActive] = useState(false);
	// Remounting replays an inView sweep without scrolling away and back.
	const [run, setRun] = useState(0);

	const hint = {
		inView: "Sweeps once as the copy scrolls into view.",
		hover: "Hover a phrase to ink it. Leave mid-stroke to see it retreat.",
		manual: "Driven by the active prop. Interrupt it at any point.",
	}[trigger];

	return (
		<div className="flex w-full max-w-lg flex-col gap-4 px-2 py-2 sm:px-0">
			<section className="rounded-2xl border border-border/80 bg-card/60 p-5 shadow-xs sm:p-6">
				<p
					key={`${trigger}-${run}`}
					className="text-pretty text-foreground text-lg leading-relaxed tracking-[-0.01em] sm:text-xl"
				>
					Good interfaces explain themselves.{" "}
					<HighlightInk
						trigger={trigger}
						active={active}
						repeat={repeat}
						color={ink.value}
					>
						Motion should point at what changed
					</HighlightInk>
					, then step aside so people can{" "}
					<HighlightInk
						trigger={trigger}
						active={active}
						repeat={repeat}
						color={ink.value}
						delay={trigger === "hover" ? 0 : 280}
					>
						read, select, and copy
					</HighlightInk>{" "}
					every word.
				</p>
				<p className="mt-4 text-muted-foreground text-xs">{hint}</p>
			</section>

			<section className="flex flex-col gap-3.5 rounded-2xl border border-border/80 bg-card/60 p-4 shadow-xs sm:p-5">
				<div
					role="group"
					aria-label="Trigger"
					className="grid grid-cols-3 gap-1 rounded-xl bg-muted/70 p-1 ring-1 ring-foreground/[0.05]"
				>
					{TRIGGERS.map((option) => {
						const selected = trigger === option.value;
						return (
							<button
								key={option.value}
								type="button"
								aria-pressed={selected}
								onClick={() => {
									setTrigger(option.value);
									setActive(false);
								}}
								className={cn(
									"min-h-8 cursor-pointer rounded-lg px-2 font-medium text-xs outline-none transition-[background-color,color,scale] duration-150 ease-out [-webkit-tap-highlight-color:transparent] focus-visible:ring-3 focus-visible:ring-ring/50 active:scale-[0.98] motion-reduce:transition-none motion-reduce:active:scale-100 sm:min-h-7",
									selected
										? "bg-background text-foreground shadow-xs ring-1 ring-foreground/[0.06] dark:bg-foreground/[0.12] dark:shadow-none dark:ring-foreground/[0.1]"
										: "text-muted-foreground hover:text-foreground",
								)}
							>
								{option.label}
							</button>
						);
					})}
				</div>

				<div className="flex flex-wrap items-center justify-between gap-3">
					<div
						role="radiogroup"
						aria-label="Ink color"
						className="flex items-center gap-1.5"
					>
						{INKS.map((option) => {
							const selected = ink.name === option.name;
							return (
								<button
									key={option.name}
									type="button"
									role="radio"
									aria-checked={selected}
									aria-label={option.name}
									onClick={() => setInk(option)}
									style={{ backgroundColor: option.value }}
									className={cn(
										"size-6 cursor-pointer rounded-full outline-none ring-offset-2 ring-offset-card transition-[scale,box-shadow] duration-150 ease-out [-webkit-tap-highlight-color:transparent] focus-visible:ring-3 focus-visible:ring-ring/50 active:scale-[0.94] motion-reduce:transition-none motion-reduce:active:scale-100",
										selected
											? "ring-2 ring-foreground/70"
											: "ring-1 ring-foreground/10",
									)}
								/>
							);
						})}
					</div>

					<div className="flex items-center gap-2">
						{trigger === "inView" ? (
							<>
								<label className="inline-flex cursor-pointer select-none items-center gap-2 text-muted-foreground text-xs">
									<input
										type="checkbox"
										checked={repeat}
										onChange={(event) => setRepeat(event.target.checked)}
										className="size-3.5 cursor-pointer accent-foreground"
									/>
									Repeat
								</label>
								<button
									type="button"
									onClick={() => setRun((current) => current + 1)}
									className={CONTROL_BUTTON}
								>
									<RotateCwIcon aria-hidden="true" className="size-3" />
									Replay
								</button>
							</>
						) : null}
						{trigger === "manual" ? (
							<button
								type="button"
								aria-pressed={active}
								onClick={() => setActive((current) => !current)}
								className={CONTROL_BUTTON}
							>
								{active ? (
									<Undo2Icon aria-hidden="true" className="size-3" />
								) : (
									<PlayIcon aria-hidden="true" className="size-3" />
								)}
								{active ? "Lift ink" : "Play"}
							</button>
						) : null}
					</div>
				</div>
			</section>
		</div>
	);
}

export default HighlightInkDemo;
