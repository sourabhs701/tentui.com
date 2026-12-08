"use client";

import { MessageCircleIcon, Repeat2Icon } from "lucide-react";
import { useState } from "react";

import { cn } from "@/lib/utils";
import {
	LIKE_BURST_COLORS,
	LikeBurst,
} from "@/registry/components/like-burst/like-burst";

const PALETTES = [
	{ value: "party", label: "Party", colors: LIKE_BURST_COLORS },
	{
		value: "rose",
		label: "Rose",
		colors: ["#f43f5e", "#fb7185", "#ec4899", "#f97316"],
	},
	{
		value: "ocean",
		label: "Ocean",
		colors: ["#0ea5e9", "#22d3ee", "#6366f1", "#14b8a6"],
	},
] as const;

type PaletteValue = (typeof PALETTES)[number]["value"];

function Segmented<T extends string>({
	label,
	value,
	options,
	onChange,
}: {
	label: string;
	value: T;
	options: readonly { value: T; label: string }[];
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

function Switch({
	label,
	checked,
	onChange,
}: {
	label: string;
	checked: boolean;
	onChange: (checked: boolean) => void;
}) {
	return (
		<button
			type="button"
			role="switch"
			aria-checked={checked}
			onClick={() => onChange(!checked)}
			className="inline-flex cursor-pointer items-center gap-2 rounded-full py-1 pr-1 font-medium text-muted-foreground text-xs outline-none transition-colors duration-150 [-webkit-tap-highlight-color:transparent] hover:text-foreground focus-visible:ring-2 focus-visible:ring-ring/60"
		>
			<span
				aria-hidden="true"
				className={cn(
					"relative inline-flex h-4 w-7 shrink-0 rounded-full transition-colors duration-150",
					checked ? "bg-foreground" : "bg-muted-foreground/30",
				)}
			>
				<span
					className={cn(
						"absolute top-0.5 left-0.5 size-3 rounded-full bg-background shadow-xs transition-transform duration-150 ease-out",
						checked && "translate-x-3",
					)}
				/>
			</span>
			{label}
		</button>
	);
}

function LikeBurstDemo() {
	const [liked, setLiked] = useState(false);
	const [count, setCount] = useState(1284);
	const [palette, setPalette] = useState<PaletteValue>("party");
	const [burst, setBurst] = useState(true);
	const [sound, setSound] = useState(false);
	const [haptics, setHaptics] = useState(true);
	const [disabled, setDisabled] = useState(false);

	const colors = PALETTES.find((option) => option.value === palette)?.colors;

	return (
		<div className="flex w-full max-w-sm flex-col gap-4 px-2 py-2 sm:px-0">
			<article className="rounded-2xl border border-border/80 bg-card p-4 text-card-foreground shadow-xs">
				<div className="flex items-center gap-3">
					<span
						aria-hidden="true"
						className="size-9 shrink-0 rounded-full bg-gradient-to-br from-amber-300 to-rose-400"
					/>
					<div className="min-w-0">
						<p className="font-medium text-sm">Mira Okafor</p>
						<p className="text-muted-foreground text-xs">2h ago</p>
					</div>
				</div>
				<p className="mt-3 text-pretty text-sm leading-relaxed">
					Shipped the new onboarding today. Twelve screens down to four, and the
					first-week retention chart finally bends the right way.
				</p>
				<div className="-ms-2.5 mt-3 flex items-center gap-1">
					<LikeBurst
						liked={liked}
						count={count}
						onLikedChange={(next, nextCount) => {
							setLiked(next);
							setCount(nextCount);
						}}
						colors={colors ? [...colors] : undefined}
						burst={burst}
						sound={sound}
						haptics={haptics}
						disabled={disabled}
					/>
					<span className="inline-flex h-9 items-center gap-1.5 px-2.5 font-medium text-muted-foreground text-sm tabular-nums">
						<MessageCircleIcon aria-hidden="true" className="size-5" />
						86
					</span>
					<span className="inline-flex h-9 items-center gap-1.5 px-2.5 font-medium text-muted-foreground text-sm tabular-nums">
						<Repeat2Icon aria-hidden="true" className="size-5" />
						31
					</span>
				</div>
			</article>

			<section className="flex flex-col gap-3 rounded-2xl border border-border/80 bg-card/60 p-4 shadow-xs">
				<div className="flex items-center justify-between gap-3">
					<span className="font-medium text-muted-foreground text-xs">
						Palette
					</span>
					<Segmented
						label="Palette"
						value={palette}
						options={PALETTES}
						onChange={setPalette}
					/>
				</div>
				<div className="grid grid-cols-2 justify-items-start gap-x-4 gap-y-1.5">
					<Switch label="Burst" checked={burst} onChange={setBurst} />
					<Switch label="Sound" checked={sound} onChange={setSound} />
					<Switch label="Haptics" checked={haptics} onChange={setHaptics} />
					<Switch label="Disabled" checked={disabled} onChange={setDisabled} />
				</div>
			</section>
		</div>
	);
}

export default LikeBurstDemo;
