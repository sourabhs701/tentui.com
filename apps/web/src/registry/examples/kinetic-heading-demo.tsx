"use client";

import { RotateCwIcon } from "lucide-react";
import { useId, useRef, useState } from "react";

import { cn } from "@/lib/utils";
import {
	KineticHeading,
	type KineticHeadingHandle,
	type KineticHeadingSplit,
	type KineticHeadingTrigger,
} from "@/registry/components/kinetic-heading/kinetic-heading";

const SPLITS: { value: KineticHeadingSplit; label: string }[] = [
	{ value: "word", label: "Word" },
	{ value: "letter", label: "Letter" },
];

const TRIGGERS: { value: KineticHeadingTrigger; label: string }[] = [
	{ value: "mount", label: "Mount" },
	{ value: "view", label: "View" },
];

const DEFAULT_STAGGER: Record<KineticHeadingSplit, number> = {
	word: 40,
	letter: 18,
};

const SECTIONS = [
	{
		title: "Motion with intent",
		body: "Each heading waits until it scrolls into view, then rises from its baseline once.",
	},
	{
		title: "Type that settles 🌿",
		body: "Graphemes stay whole, so emoji, accents and flags never split mid-character.",
	},
	{
		title: "Quiet by default,\nloud when it counts",
		body: "Line breaks are preserved and the final layout never shifts.",
	},
] as const;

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
							: "text-muted-foreground hover:text-foreground",
					)}
				>
					{option.label}
				</button>
			))}
		</div>
	);
}

function KineticHeadingDemo() {
	const [split, setSplit] = useState<KineticHeadingSplit>("word");
	const [trigger, setTrigger] = useState<KineticHeadingTrigger>("mount");
	const [stagger, setStagger] = useState(DEFAULT_STAGGER.word);
	const headingRef = useRef<KineticHeadingHandle>(null);
	const staggerId = useId();

	const replay = () => headingRef.current?.replay();

	return (
		<div className="flex w-full max-w-lg flex-col gap-4 px-2 py-2 sm:px-0">
			<section className="flex flex-col gap-5 rounded-2xl border border-border/80 bg-card/60 p-4 shadow-xs sm:p-5">
				<div className="flex flex-wrap items-center justify-between gap-2">
					<div className="flex flex-wrap items-center gap-2">
						<Segmented
							label="Split"
							value={split}
							options={SPLITS}
							onChange={(next) => {
								setSplit(next);
								setStagger(DEFAULT_STAGGER[next]);
							}}
						/>
						<Segmented
							label="Trigger"
							value={trigger}
							options={TRIGGERS}
							onChange={setTrigger}
						/>
					</div>
					<button
						type="button"
						onClick={replay}
						className="inline-flex h-7 shrink-0 cursor-pointer items-center gap-1.5 rounded-lg border border-border/80 bg-background px-2.5 font-medium text-muted-foreground text-xs outline-none transition-[background-color,color,transform] duration-150 ease-out [-webkit-tap-highlight-color:transparent] hover:bg-muted/70 hover:text-foreground focus-visible:ring-3 focus-visible:ring-ring/50 active:scale-[0.97]"
					>
						<RotateCwIcon aria-hidden="true" className="size-3" />
						Replay
					</button>
				</div>

				<div className="flex min-h-36 items-center">
					<KineticHeading
						// Remounting on trigger change re-arms the one-shot view reveal.
						key={trigger}
						ref={headingRef}
						as="h3"
						split={split}
						trigger={trigger}
						stagger={stagger}
						className="font-semibold text-3xl text-foreground leading-[1.08] tracking-[-0.03em] sm:text-4xl"
					>
						Headlines that arrive one beat at a time
					</KineticHeading>
				</div>

				<div className="flex items-center gap-3">
					<label
						htmlFor={staggerId}
						className="shrink-0 font-medium text-muted-foreground text-xs"
					>
						Stagger
					</label>
					<input
						id={staggerId}
						type="range"
						min={0}
						max={split === "word" ? 120 : 60}
						step={1}
						value={stagger}
						onChange={(event) => setStagger(Number(event.target.value))}
						onPointerUp={replay}
						onKeyUp={(event) => {
							if (event.key.startsWith("Arrow")) replay();
						}}
						className="h-1 w-full cursor-pointer accent-foreground"
					/>
					<output
						htmlFor={staggerId}
						className="w-12 shrink-0 text-right font-mono text-muted-foreground text-xs tabular-nums"
					>
						{stagger} ms
					</output>
				</div>
			</section>

			<section className="overflow-hidden rounded-2xl border border-border/80 bg-card/60 shadow-xs">
				<p className="border-border/70 border-b px-4 py-2.5 font-medium text-muted-foreground text-xs sm:px-5">
					Scroll to reveal
				</p>
				<div
					// biome-ignore lint/a11y/noNoninteractiveTabindex: lets keyboard users scroll the region
					tabIndex={0}
					role="region"
					aria-label="View-triggered headings"
					className="flex h-64 flex-col gap-24 overflow-y-auto px-4 pt-6 pb-16 outline-none focus-visible:ring-2 focus-visible:ring-ring/50 focus-visible:ring-inset sm:px-5"
				>
					<p className="text-muted-foreground text-sm">
						Each heading below uses{" "}
						<code className="font-mono text-foreground text-xs">
							trigger="view"
						</code>
						.
					</p>
					{SECTIONS.map((section) => (
						<div key={section.title} className="flex flex-col gap-2">
							<KineticHeading
								key={`${section.title}-${split}`}
								as="h4"
								split={split}
								trigger="view"
								className="font-semibold text-2xl text-foreground leading-[1.1] tracking-[-0.025em]"
							>
								{section.title}
							</KineticHeading>
							<p className="text-muted-foreground text-sm">{section.body}</p>
						</div>
					))}
				</div>
			</section>
		</div>
	);
}

export default KineticHeadingDemo;
