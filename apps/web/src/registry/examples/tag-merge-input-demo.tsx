"use client";

import { MotionConfig } from "motion/react";
import { useId, useState } from "react";

import { cn } from "@/lib/utils";
import {
	keepTarget,
	sumTagCounts,
	TagMergeInput,
	type TagMergeTag,
} from "@/registry/components/tag-merge-input/tag-merge-input";

const INITIAL_TAGS: TagMergeTag[] = [
	{ id: "react", label: "React", count: 24 },
	{ id: "reactjs", label: "ReactJS", count: 6 },
	{ id: "ui", label: "UI", count: 12 },
	{ id: "design", label: "Design", count: 8 },
	{ id: "a11y", label: "a11y", count: 4 },
	{ id: "accessibility", label: "Accessibility", count: 9 },
];

const MODE_OPTIONS = [
	{ value: "controlled", label: "Controlled" },
	{ value: "uncontrolled", label: "Uncontrolled" },
] as const;

const STRATEGY_OPTIONS = [
	{ value: "sum", label: "Sum counts" },
	{ value: "keep", label: "Keep target" },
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

function TagMergeInputDemo() {
	const sliderId = useId();
	const [mode, setMode] = useState<"controlled" | "uncontrolled">("controlled");
	const [strategy, setStrategy] = useState<"sum" | "keep">("sum");
	const [maxTags, setMaxTags] = useState(10);
	const [sound, setSound] = useState(false);
	const [disabled, setDisabled] = useState(false);
	const [reduceMotion, setReduceMotion] = useState(false);
	const [tags, setTags] = useState(INITIAL_TAGS);
	// Remounts the uncontrolled field on reset or mode switch.
	const [generation, setGeneration] = useState(0);
	const [log, setLog] = useState<string[]>([]);

	const reset = () => {
		setTags(INITIAL_TAGS);
		setLog([]);
		setGeneration((n) => n + 1);
	};

	const shared = {
		label: "Post tags",
		maxTags,
		disabled,
		sound,
		mergeTags: strategy === "sum" ? sumTagCounts : keepTarget,
		onMerge: (source: TagMergeTag, target: TagMergeTag, merged: TagMergeTag) =>
			setLog((entries) =>
				[
					`onMerge("${source.label}" → "${target.label}")${
						merged.count === undefined ? "" : ` count ${merged.count}`
					}`,
					...entries,
				].slice(0, 3),
			),
	};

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
								setMode(next);
								setGeneration((n) => n + 1);
							}}
						/>
						<Segmented
							label="Merge strategy"
							value={strategy}
							options={STRATEGY_OPTIONS}
							onChange={setStrategy}
						/>
					</div>
					<div className="flex flex-wrap items-center gap-2">
						<label
							htmlFor={sliderId}
							className="flex items-center gap-2 text-[11.5px] text-muted-foreground"
						>
							Max tags
							<input
								id={sliderId}
								type="range"
								min={4}
								max={12}
								value={maxTags}
								onChange={(event) => setMaxTags(Number(event.target.value))}
								className="h-1 w-24 cursor-pointer accent-foreground"
							/>
							<span className="w-4 font-medium text-foreground tabular-nums">
								{maxTags}
							</span>
						</label>
						<Toggle pressed={sound} onPressedChange={setSound}>
							Sound
						</Toggle>
						<Toggle pressed={disabled} onPressedChange={setDisabled}>
							Disabled
						</Toggle>
						<Toggle pressed={reduceMotion} onPressedChange={setReduceMotion}>
							Reduced motion
						</Toggle>
						<button
							type="button"
							onClick={reset}
							className="ms-auto cursor-pointer rounded-full px-2.5 py-1 font-medium text-[11.5px] text-muted-foreground outline-none transition-colors duration-150 focus-visible:ring-2 focus-visible:ring-ring/60 [@media(hover:hover)_and_(pointer:fine)]:hover:text-foreground"
						>
							Reset
						</button>
					</div>

					<div className="flex flex-col gap-2 py-3">
						<span className="px-0.5 font-medium text-[13px] text-foreground">
							Post tags
						</span>
						{mode === "controlled" ? (
							<TagMergeInput
								key={`controlled-${generation}`}
								{...shared}
								tags={tags}
								onTagsChange={setTags}
							/>
						) : (
							<TagMergeInput
								key={`uncontrolled-${generation}`}
								{...shared}
								defaultTags={INITIAL_TAGS}
							/>
						)}
						<p className="px-0.5 text-[11.5px] text-muted-foreground">
							Drag a tag onto another to merge. Enter or comma adds, Backspace
							removes.
						</p>
					</div>

					<div className="min-h-12 font-mono text-[11px] text-muted-foreground leading-relaxed">
						{log.length > 0 ? (
							log.map((entry, index) => (
								<p key={`${entry}-${log.length - index}`}>{entry}</p>
							))
						) : (
							<p>
								{mode === "controlled"
									? `tags: ${tags.length} · ${tags.map((tag) => tag.label).join(", ")}`
									: "Merge two tags to see onMerge."}
							</p>
						)}
					</div>
				</section>
			</div>
		</MotionConfig>
	);
}

export default TagMergeInputDemo;
