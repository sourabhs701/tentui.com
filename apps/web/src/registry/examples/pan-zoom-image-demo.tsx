"use client";

import { useId, useState } from "react";

import { cn } from "@/lib/utils";
import {
	PanZoomImage,
	type PanZoomImageFit,
} from "@/registry/components/pan-zoom-image/pan-zoom-image";

type PhotoId = "london" | "chicago";
type Mode = "uncontrolled" | "controlled";

const PHOTOS: Record<
	PhotoId,
	{ src: string; alt: string; width: number; height: number }
> = {
	london: {
		src: "https://images.unsplash.com/photo-1513635269975-59663e0ac1ad?auto=format&fit=max&w=2400&q=80",
		alt: "Aerial view of London at dusk, with the Thames winding past Tower Bridge",
		width: 2400,
		height: 1600,
	},
	chicago: {
		src: "https://images.unsplash.com/photo-1477959858617-67f85cf4f1df?auto=format&fit=max&w=2400&q=80",
		alt: "Chicago skyscrapers along Lake Michigan under a pink evening sky",
		width: 2400,
		height: 1476,
	},
};

const PHOTO_OPTIONS: { value: PhotoId; label: string }[] = [
	{ value: "london", label: "London" },
	{ value: "chicago", label: "Chicago" },
];

const FIT_OPTIONS: { value: PanZoomImageFit; label: string }[] = [
	{ value: "contain", label: "Contain" },
	{ value: "cover", label: "Cover" },
];

const MODE_OPTIONS: { value: Mode; label: string }[] = [
	{ value: "uncontrolled", label: "Uncontrolled" },
	{ value: "controlled", label: "Controlled" },
];

const PRESETS = [1, 2, 3];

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

function Range({
	label,
	value,
	min,
	max,
	step,
	onChange,
}: {
	label: string;
	value: number;
	min: number;
	max: number;
	step: number;
	onChange: (value: number) => void;
}) {
	const id = useId();
	return (
		<div className="flex items-center gap-3">
			<label
				htmlFor={id}
				className="w-24 shrink-0 font-medium text-muted-foreground text-xs"
			>
				{label}
			</label>
			<input
				id={id}
				type="range"
				min={min}
				max={max}
				step={step}
				value={value}
				onChange={(event) => onChange(Number(event.target.value))}
				className="h-1 w-full cursor-pointer accent-foreground"
			/>
			<output
				htmlFor={id}
				className="w-10 shrink-0 text-right font-mono text-muted-foreground text-xs tabular-nums"
			>
				{value}×
			</output>
		</div>
	);
}

function PanZoomImageDemo() {
	const [photoId, setPhotoId] = useState<PhotoId>("london");
	const [fit, setFit] = useState<PanZoomImageFit>("contain");
	const [mode, setMode] = useState<Mode>("uncontrolled");
	const [minZoom, setMinZoom] = useState(1);
	const [maxZoom, setMaxZoom] = useState(4);
	const [doubleTapZoom, setDoubleTapZoom] = useState(2.5);
	const [zoom, setZoom] = useState(1);
	const [lastReported, setLastReported] = useState(1);

	const photo = PHOTOS[photoId];
	const controlled = mode === "controlled";

	return (
		<div className="flex w-full max-w-xl flex-col gap-4 px-2 py-2 sm:px-0">
			<section className="flex flex-col gap-3 rounded-2xl border border-border/80 bg-card/60 p-3 shadow-xs sm:p-4">
				<PanZoomImage
					// A new photo or state mode starts again from a clean fit.
					key={`${photoId}-${mode}`}
					{...photo}
					label={`${photoId === "london" ? "London" : "Chicago"} photo`}
					fit={fit}
					minZoom={minZoom}
					maxZoom={maxZoom}
					doubleTapZoom={doubleTapZoom}
					zoom={controlled ? zoom : undefined}
					onZoomChange={(next) => {
						setLastReported(next);
						if (controlled) setZoom(next);
					}}
					className="aspect-3/2 rounded-xl"
				/>

				<div className="flex min-h-7 flex-wrap items-center justify-between gap-2">
					<p className="font-mono text-muted-foreground text-xs tabular-nums">
						onZoomChange: {Math.round(lastReported * 100)}%
					</p>
					{controlled ? (
						<div
							role="group"
							aria-label="Set zoom"
							className="flex items-center gap-1.5"
						>
							{PRESETS.map((preset) => (
								<button
									key={preset}
									type="button"
									aria-pressed={Math.abs(zoom - preset) < 0.01}
									onClick={() =>
										setZoom(Math.min(Math.max(preset, minZoom), maxZoom))
									}
									className={cn(
										"h-7 cursor-pointer rounded-lg border px-2.5 font-medium text-xs outline-none transition-[background-color,color,border-color,transform] duration-150 ease-out [-webkit-tap-highlight-color:transparent] focus-visible:ring-3 focus-visible:ring-ring/50 active:scale-[0.97]",
										Math.abs(zoom - preset) < 0.01
											? "border-foreground/15 bg-foreground text-background"
											: "border-border/80 bg-background text-muted-foreground hover:bg-muted/70 hover:text-foreground",
									)}
								>
									{preset === 1 ? "Fit" : `${preset}×`}
								</button>
							))}
						</div>
					) : (
						<p className="text-muted-foreground text-xs">
							<span className="[@media(pointer:coarse)]:hidden">
								⌘/Ctrl + scroll, drag, or double-click
							</span>
							<span className="hidden [@media(pointer:coarse)]:inline">
								Pinch, drag, or double-tap
							</span>
						</p>
					)}
				</div>
			</section>

			<section className="flex flex-col gap-3 rounded-2xl border border-border/80 bg-card/60 p-4 shadow-xs sm:p-5">
				<Segmented
					label="Photo"
					value={photoId}
					options={PHOTO_OPTIONS}
					onChange={setPhotoId}
				/>
				<Segmented
					label="Fit"
					value={fit}
					options={FIT_OPTIONS}
					onChange={setFit}
				/>
				<Segmented
					label="State"
					value={mode}
					options={MODE_OPTIONS}
					onChange={(next) => {
						setMode(next);
						setZoom(1);
						setLastReported(1);
					}}
				/>
				<Range
					label="Min zoom"
					value={minZoom}
					min={0.5}
					max={1}
					step={0.25}
					onChange={setMinZoom}
				/>
				<Range
					label="Max zoom"
					value={maxZoom}
					min={2}
					max={8}
					step={1}
					onChange={setMaxZoom}
				/>
				<Range
					label="Double-tap"
					value={doubleTapZoom}
					min={1.5}
					max={4}
					step={0.5}
					onChange={setDoubleTapZoom}
				/>
			</section>
		</div>
	);
}

export default PanZoomImageDemo;
