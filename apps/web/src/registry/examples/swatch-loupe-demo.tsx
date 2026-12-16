"use client";

import { MotionConfig } from "motion/react";
import { useId, useMemo, useState } from "react";

import { cn } from "@/lib/utils";
import {
	SwatchLoupe,
	type SwatchLoupeSwatch,
} from "@/registry/components/swatch-loupe/swatch-loupe";

/** A 24-step palette walking the hue wheel. */
const PALETTE: SwatchLoupeSwatch[] = [
	{ value: "#ef4444", label: "Red" },
	{ value: "#f97316", label: "Orange" },
	{ value: "#f59e0b", label: "Amber" },
	{ value: "#eab308", label: "Yellow" },
	{ value: "#84cc16", label: "Lime" },
	{ value: "#22c55e", label: "Green" },
	{ value: "#10b981", label: "Emerald" },
	{ value: "#14b8a6", label: "Teal" },
	{ value: "#06b6d4", label: "Cyan" },
	{ value: "#0ea5e9", label: "Sky" },
	{ value: "#3b82f6", label: "Blue" },
	{ value: "#6366f1", label: "Indigo" },
	{ value: "#8b5cf6", label: "Violet" },
	{ value: "#a855f7", label: "Purple" },
	{ value: "#d946ef", label: "Fuchsia" },
	{ value: "#ec4899", label: "Pink" },
	{ value: "#f43f5e", label: "Rose" },
	{ value: "#b45309", label: "Bronze" },
	{ value: "#78716c", label: "Stone" },
	{ value: "#64748b", label: "Slate" },
	{ value: "#334155", label: "Graphite" },
	{ value: "#18181b", label: "Ink" },
	{ value: "#0c4a6e", label: "Navy" },
	{ value: "#4c0519", label: "Wine" },
];

const LIGHTS: SwatchLoupeSwatch[] = [
	{ value: "#ffffff", label: "White" },
	{ value: "#fef3c7", label: "Cream" },
	{ value: "#e0f2fe", label: "Ice" },
];

/** Teal sits early in the hue walk, so it survives the default 12 swatches with lights on. */
const DEFAULT_VALUE = "#14b8a6";

function isSelectable(swatches: SwatchLoupeSwatch[], value: string | null) {
	return swatches.some((swatch) => swatch.value === value && !swatch.disabled);
}

/**
 * When the slider or a toggle removes the selected colour, keeps a visible one
 * selected: the enabled swatch closest to where the old value used to sit.
 */
function fallbackValue(
	swatches: SwatchLoupeSwatch[],
	previous: SwatchLoupeSwatch[],
	value: string | null,
) {
	if (isSelectable(swatches, value)) return value;
	const from = Math.max(
		previous.findIndex((swatch) => swatch.value === value),
		0,
	);
	let best: string | null = null;
	let bestDistance = Number.POSITIVE_INFINITY;
	for (const [index, swatch] of swatches.entries()) {
		const distance = Math.abs(index - from);
		if (swatch.disabled || distance >= bestDistance) continue;
		best = swatch.value;
		bestDistance = distance;
	}
	return best;
}

const MODE_OPTIONS = [
	{ value: "controlled", label: "Controlled" },
	{ value: "uncontrolled", label: "Uncontrolled" },
] as const;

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

function SwatchLoupeDemo() {
	const sliderId = useId();
	const labelId = useId();
	const [mode, setMode] = useState<"controlled" | "uncontrolled">("controlled");
	const [count, setCount] = useState(12);
	const [withLights, setWithLights] = useState(true);
	const [withDisabled, setWithDisabled] = useState(true);
	const [sound, setSound] = useState(false);
	const [reduceMotion, setReduceMotion] = useState(false);
	const [value, setValue] = useState<string | null>(DEFAULT_VALUE);
	// Mirrors the uncontrolled picker's value so a remount can restore it.
	const [ownValue, setOwnValue] = useState<string | null>(DEFAULT_VALUE);
	const [preview, setPreview] = useState<string | null>(null);
	// Remounts the uncontrolled picker on mode switch.
	const [generation, setGeneration] = useState(0);

	const swatches = useMemo(() => {
		const base = PALETTE.slice(0, count).map((swatch, index) =>
			withDisabled && index === 2 ? { ...swatch, disabled: true } : swatch,
		);
		if (!withLights) return base;
		// Lights replace the last few so the count stays what the slider says.
		const room = Math.max(count - LIGHTS.length, 0);
		return [...base.slice(0, room), ...LIGHTS].slice(0, count);
	}, [count, withLights, withDisabled]);

	// Adjust state while rendering (no effect, so no frame with an orphaned value).
	const [previousSwatches, setPreviousSwatches] = useState(swatches);
	if (previousSwatches !== swatches) {
		setPreviousSwatches(swatches);
		const nextValue = fallbackValue(swatches, previousSwatches, value);
		if (nextValue !== value) setValue(nextValue);
		const nextOwn = fallbackValue(swatches, previousSwatches, ownValue);
		if (nextOwn !== ownValue) {
			setOwnValue(nextOwn);
			// The uncontrolled picker only reads defaultValue on mount.
			if (mode === "uncontrolled") setGeneration((n) => n + 1);
		}
	}

	const shared = {
		"aria-labelledby": labelId,
		swatches,
		sound,
		onPreviewChange: setPreview,
	};
	const current = swatches.find((swatch) => swatch.value === value);

	return (
		<MotionConfig reducedMotion={reduceMotion ? "always" : "user"}>
			<div className="flex w-full max-w-lg flex-col gap-4 px-2 py-2 sm:px-0">
				<section className="flex flex-col gap-5 rounded-2xl border border-border/80 bg-card/60 p-4 shadow-xs sm:p-5">
					<div className="flex flex-wrap items-center gap-2">
						<Segmented
							label="State"
							value={mode}
							options={MODE_OPTIONS}
							onChange={(next) => {
								// Carry the selection across, so switching modes never jumps.
								if (next === "uncontrolled") setOwnValue(value);
								else setValue(ownValue);
								setMode(next);
								setGeneration((n) => n + 1);
							}}
						/>
						<label
							htmlFor={sliderId}
							className="flex items-center gap-2 text-[11.5px] text-muted-foreground"
						>
							Swatches
							<input
								id={sliderId}
								type="range"
								min={3}
								max={24}
								value={count}
								onChange={(event) => setCount(Number(event.target.value))}
								className="h-1 w-24 cursor-pointer accent-foreground"
							/>
							<span className="w-5 font-medium text-foreground tabular-nums">
								{count}
							</span>
						</label>
					</div>
					<div className="flex flex-wrap items-center gap-2">
						<Toggle pressed={withLights} onPressedChange={setWithLights}>
							Light swatches
						</Toggle>
						<Toggle pressed={withDisabled} onPressedChange={setWithDisabled}>
							Disabled swatch
						</Toggle>
						<Toggle pressed={sound} onPressedChange={setSound}>
							Sound
						</Toggle>
						<Toggle pressed={reduceMotion} onPressedChange={setReduceMotion}>
							Reduced motion
						</Toggle>
					</div>

					<div className="flex flex-col gap-2 pt-12 pb-1">
						<span
							id={labelId}
							className="px-2.5 font-medium text-[13px] text-foreground"
						>
							Brand colour
						</span>
						{mode === "controlled" ? (
							<SwatchLoupe
								key={`controlled-${generation}`}
								{...shared}
								value={value}
								onValueChange={setValue}
							/>
						) : (
							<SwatchLoupe
								key={`uncontrolled-${generation}`}
								{...shared}
								defaultValue={ownValue}
								onValueChange={setOwnValue}
							/>
						)}
					</div>

					<div className="min-h-5 px-2.5 font-mono text-[11px] text-muted-foreground">
						{preview
							? `preview: ${preview}`
							: mode === "controlled"
								? `value: ${current ? `${current.value} (${current.label})` : String(value)}`
								: "Uncontrolled: the picker keeps its own value."}
					</div>
				</section>
			</div>
		</MotionConfig>
	);
}

export default SwatchLoupeDemo;
