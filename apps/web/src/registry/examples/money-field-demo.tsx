"use client";

import { useState } from "react";

import { cn } from "@/lib/utils";
import { MoneyField } from "@/registry/components/money-field/money-field";

const CURRENCIES = {
	USD: { locale: "en-US", start: 125000, fee: 30 },
	EUR: { locale: "de-DE", start: 98050, fee: 25 },
	JPY: { locale: "ja-JP", start: 18400, fee: 40 },
} as const;

type Currency = keyof typeof CURRENCIES;
type Mode = "controlled" | "uncontrolled";

/** Card processing: 2.9% plus a fixed fee, in minor units. */
const withFees = (amount: number, fee: number) =>
	amount === 0 ? 0 : Math.round(amount * 1.029) + fee;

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

function MoneyFieldDemo() {
	const [currency, setCurrency] = useState<Currency>("USD");
	const [mode, setMode] = useState<Mode>("controlled");
	const [limits, setLimits] = useState(true);
	const [amount, setAmount] = useState<number>(CURRENCIES.USD.start);
	const config = CURRENCIES[currency];

	const switchCurrency = (next: Currency) => {
		setCurrency(next);
		setAmount(CURRENCIES[next].start);
	};

	return (
		<div className="flex w-full max-w-sm flex-col gap-5 rounded-2xl border bg-card p-5 text-card-foreground shadow-xs">
			<div className="flex flex-wrap gap-x-5 gap-y-3">
				<Segmented
					label="Currency"
					options={["USD", "EUR", "JPY"] as const}
					value={currency}
					onChange={switchCurrency}
				/>
				<Segmented
					label="State"
					options={["controlled", "uncontrolled"] as const}
					value={mode}
					onChange={(next) => {
						setMode(next);
						setAmount(config.start);
					}}
				/>
			</div>

			<label className="flex cursor-pointer items-center justify-between gap-3 text-sm">
				<span>
					<span className="block font-medium">Limits</span>
					<span className="block text-muted-foreground text-xs">
						100 to 1,000,000 minor units, checked on blur
					</span>
				</span>
				<input
					type="checkbox"
					checked={limits}
					onChange={(event) => setLimits(event.target.checked)}
					className="size-4 cursor-pointer accent-primary"
				/>
			</label>

			<MoneyField
				// Uncontrolled fields restart from `defaultValue` when the currency changes.
				key={mode === "uncontrolled" ? currency : "controlled"}
				label="Amount"
				size="lg"
				currency={currency}
				locale={config.locale}
				min={limits ? 100 : undefined}
				max={limits ? 1_000_000 : undefined}
				{...(mode === "controlled"
					? { value: amount, onValueChange: setAmount }
					: { defaultValue: config.start, onValueChange: setAmount })}
			/>

			<div className="flex items-center justify-between gap-4 border-t pt-4">
				<div className="min-w-0">
					<p className="font-medium text-sm">Total with fees</p>
					<p className="text-muted-foreground text-xs">
						2.9% + fixed fee, read-only
					</p>
				</div>
				<MoneyField
					aria-label="Total with fees"
					readOnly
					variant="ghost"
					align="end"
					currency={currency}
					locale={config.locale}
					value={withFees(amount, config.fee)}
					className="w-auto"
				/>
			</div>

			<div className="flex items-center justify-between gap-3 text-muted-foreground text-xs">
				<span className="font-mono tabular-nums">
					value = {amount.toLocaleString("en-US")}
				</span>
				{mode === "controlled" ? (
					<button
						type="button"
						onClick={() => setAmount(0)}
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

export default MoneyFieldDemo;
