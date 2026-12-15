"use client";

import { useRef, useState } from "react";

import { cn } from "@/lib/utils";
import {
	NaturalDateField,
	type NaturalDateFieldHandle,
} from "@/registry/components/natural-date-field/natural-date-field";

type Mode = "controlled" | "uncontrolled";
type Zone = "local" | "London" | "Tokyo";
type Limit = "none" | "future";

const ZONES: Record<Zone, string | undefined> = {
	local: undefined,
	London: "Europe/London",
	Tokyo: "Asia/Tokyo",
};

/** One phrase per rule the parser knows. */
const SAMPLES = [
	"tomorrow 9am",
	"next Tuesday 3pm",
	"Friday at 5",
	"in 2 weeks",
	"in 90 minutes",
	"Dec 24 6:30pm",
	"the 1st",
	"end of month",
	"this weekend",
	"3 days ago",
	"someday",
] as const;

function Segmented<T extends string>({
	label,
	options,
	value,
	onChange,
}: {
	label: string;
	options: readonly T[];
	value: T;
	onChange: (value: T) => void;
}) {
	return (
		<fieldset className="flex min-w-0 flex-col gap-1.5">
			<legend className="mb-1.5 text-muted-foreground text-xs">{label}</legend>
			<div className="inline-flex w-fit rounded-lg bg-muted p-0.5">
				{options.map((option) => (
					<button
						key={option}
						type="button"
						aria-pressed={value === option}
						onClick={() => onChange(option)}
						className={cn(
							"inline-flex h-7 pointer-coarse:h-9 cursor-pointer items-center rounded-md px-2.5 font-medium text-xs capitalize outline-none transition-[color,background-color,box-shadow] duration-150 focus-visible:ring-3 focus-visible:ring-ring/50",
							value === option
								? "bg-background text-foreground shadow-xs dark:bg-input/60"
								: "text-muted-foreground hover:text-foreground",
						)}
					>
						{option}
					</button>
				))}
			</div>
		</fieldset>
	);
}

function NaturalDateFieldDemo() {
	const [mode, setMode] = useState<Mode>("controlled");
	const [zone, setZone] = useState<Zone>("local");
	const [limit, setLimit] = useState<Limit>("future");
	const [value, setValue] = useState<Date | null>(null);
	const field = useRef<NaturalDateFieldHandle>(null);

	return (
		<div className="flex w-full max-w-md flex-col gap-5 rounded-2xl border bg-card p-5 text-card-foreground shadow-xs">
			<div className="flex flex-wrap gap-x-5 gap-y-3">
				<Segmented
					label="State"
					options={["controlled", "uncontrolled"] as const}
					value={mode}
					onChange={(next) => {
						setMode(next);
						setValue(null);
					}}
				/>
				<Segmented
					label="Time zone"
					options={["local", "London", "Tokyo"] as const}
					value={zone}
					onChange={setZone}
				/>
				<Segmented
					label="Min date"
					options={["none", "future"] as const}
					value={limit}
					onChange={setLimit}
				/>
			</div>

			<NaturalDateField
				// Uncontrolled fields own their value, so switching modes starts fresh.
				key={mode}
				ref={field}
				label="Due date"
				timeZone={ZONES[zone]}
				minDate={limit === "future" ? new Date() : undefined}
				{...(mode === "controlled"
					? { value, onValueChange: setValue }
					: { onValueChange: setValue })}
			/>

			<div className="flex flex-col gap-2">
				<p className="text-muted-foreground text-xs">
					Click a phrase to fill the field, then press Enter
				</p>
				<div className="flex flex-wrap gap-1.5">
					{SAMPLES.map((phrase) => (
						<button
							key={phrase}
							type="button"
							onClick={() => {
								field.current?.setPhrase(phrase);
								field.current?.focus();
							}}
							className="inline-flex h-7 pointer-coarse:h-9 cursor-pointer items-center rounded-full border border-border px-2.5 text-muted-foreground text-xs outline-none transition-[color,background-color,transform] duration-150 hover:bg-muted hover:text-foreground focus-visible:ring-3 focus-visible:ring-ring/50 active:scale-[0.97]"
						>
							{phrase}
						</button>
					))}
				</div>
			</div>

			<div className="flex items-center justify-between gap-3 border-t pt-4 text-muted-foreground text-xs">
				<span className="min-w-0 truncate font-mono tabular-nums">
					value = {value ? value.toISOString() : "null"}
				</span>
				{mode === "controlled" ? (
					<button
						type="button"
						onClick={() => setValue(null)}
						className="cursor-pointer rounded-md px-2 py-1 font-medium outline-none transition-colors hover:bg-muted hover:text-foreground focus-visible:ring-3 focus-visible:ring-ring/50"
					>
						Reset
					</button>
				) : (
					<span>Field owns its state</span>
				)}
			</div>
		</div>
	);
}

export default NaturalDateFieldDemo;
