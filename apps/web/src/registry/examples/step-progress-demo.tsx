"use client";

import { useState } from "react";

import { cn } from "@/lib/utils";
import {
	StepProgress,
	type StepProgressOrientation,
	type StepProgressStep,
} from "@/registry/components/step-progress/step-progress";

const STEPS = [
	{ label: "Account", description: "Email and password" },
	{ label: "Plan", description: "Pick a tier" },
	{ label: "Payment", description: "Card details" },
	{ label: "Shipping", description: "Where it goes" },
	{ label: "Review", description: "Confirm and pay" },
];

/** The step the error toggle flags. */
const ERROR_STEP = 2;

const ORIENTATIONS: { value: StepProgressOrientation; label: string }[] = [
	{ value: "horizontal", label: "Horizontal" },
	{ value: "vertical", label: "Vertical" },
];

const ERRORS: { value: "off" | "on"; label: string }[] = [
	{ value: "off", label: "Valid" },
	{ value: "on", label: "Card declined" },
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

const buttonClassName =
	"inline-flex h-8 cursor-pointer items-center justify-center rounded-full px-3.5 font-medium text-xs outline-none transition-[background-color,color,opacity,transform] duration-150 ease-out [-webkit-tap-highlight-color:transparent] focus-visible:ring-3 focus-visible:ring-ring/50 active:scale-[0.97] disabled:pointer-events-none disabled:opacity-40";

function StepProgressDemo() {
	const [step, setStep] = useState(1);
	const [orientation, setOrientation] =
		useState<StepProgressOrientation>("horizontal");
	const [error, setError] = useState<"off" | "on">("off");
	const vertical = orientation === "vertical";

	const steps: StepProgressStep[] = STEPS.map((item, index) => ({
		label: item.label,
		// Descriptions read best beside the dots, so they show in the column.
		description: vertical ? item.description : undefined,
		error: error === "on" && index === ERROR_STEP,
	}));

	const done = step >= STEPS.length;

	return (
		<div className="flex w-full max-w-lg flex-col gap-4 px-2 py-2 sm:px-0">
			<section className="flex flex-col gap-6 rounded-2xl border border-border/80 bg-card/60 p-4 shadow-xs sm:p-5">
				<div className="flex flex-wrap items-center gap-2">
					<Segmented
						label="Orientation"
						value={orientation}
						options={ORIENTATIONS}
						onChange={setOrientation}
					/>
					<Segmented
						label={`${STEPS[ERROR_STEP]?.label} step`}
						value={error}
						options={ERRORS}
						onChange={setError}
					/>
				</div>

				<div
					className={cn(
						"flex min-h-48 items-center",
						vertical && "min-h-80 justify-center",
					)}
				>
					<StepProgress
						steps={steps}
						step={step}
						onStepChange={setStep}
						orientation={orientation}
						haptic
						className={cn(vertical && "w-auto min-w-48")}
					/>
				</div>

				<div className="flex items-center justify-between gap-3 border-border/70 border-t pt-4">
					<p className="min-w-0 truncate text-muted-foreground text-xs tabular-nums">
						{done
							? `All ${STEPS.length} steps complete`
							: `Step ${step + 1} of ${STEPS.length}: ${STEPS[step]?.label}`}
					</p>
					<div className="flex shrink-0 items-center gap-1.5">
						<button
							type="button"
							disabled={step === 0}
							onClick={() => setStep((current) => Math.max(0, current - 1))}
							className={cn(
								buttonClassName,
								"border border-border/80 bg-background text-foreground hover:bg-muted/70",
							)}
						>
							Back
						</button>
						<button
							type="button"
							disabled={done}
							onClick={() =>
								setStep((current) => Math.min(STEPS.length, current + 1))
							}
							className={cn(
								buttonClassName,
								"min-w-16 bg-primary text-primary-foreground hover:bg-primary/85",
							)}
						>
							{step === STEPS.length - 1 ? "Finish" : "Next"}
						</button>
					</div>
				</div>
			</section>
			<p className="px-1 text-muted-foreground text-xs">
				Click a completed step to go back to it, or press Next several times
				quickly: the fill retargets from wherever it is.
			</p>
		</div>
	);
}

export default StepProgressDemo;
