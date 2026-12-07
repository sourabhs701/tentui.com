"use client";

import { useState } from "react";

import { cn } from "@/lib/utils";
import { StepProgress } from "@/registry/components/step-progress/step-progress";

const STEPS = ["Account", "Plan", "Payment", "Review"];

const buttonClassName =
	"inline-flex h-8 cursor-pointer items-center rounded-full px-3.5 font-medium text-xs outline-none transition-[background-color,color,opacity,transform] duration-150 ease-out [-webkit-tap-highlight-color:transparent] focus-visible:ring-3 focus-visible:ring-ring/50 active:scale-[0.97] disabled:pointer-events-none disabled:opacity-40";

function StepProgressPreview() {
	const [step, setStep] = useState(2);
	const done = step >= STEPS.length;

	return (
		<div className="flex w-full max-w-sm flex-col gap-7 px-2">
			<StepProgress steps={STEPS} step={step} onStepChange={setStep} haptic />

			<div className="flex items-center justify-between gap-3 border-border/70 border-t pt-4">
				<p className="text-muted-foreground text-xs tabular-nums">
					{done ? "All done" : `Step ${step + 1} of ${STEPS.length}`}
				</p>
				<div className="flex items-center gap-1.5">
					<button
						type="button"
						data-slot="step-progress-back"
						disabled={step === 0}
						onClick={() => setStep((current) => Math.max(0, current - 1))}
						className={cn(
							buttonClassName,
							"text-muted-foreground hover:bg-muted hover:text-foreground",
						)}
					>
						Back
					</button>
					<button
						type="button"
						data-slot="step-progress-next"
						onClick={() =>
							setStep((current) => (current >= STEPS.length ? 0 : current + 1))
						}
						className={cn(
							buttonClassName,
							"min-w-20 justify-center bg-primary text-primary-foreground hover:bg-primary/85",
						)}
					>
						{done
							? "Restart"
							: step === STEPS.length - 1
								? "Finish"
								: "Continue"}
					</button>
				</div>
			</div>
		</div>
	);
}

export default StepProgressPreview;
