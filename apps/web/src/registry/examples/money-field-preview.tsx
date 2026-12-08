"use client";

import { useState } from "react";

import { MoneyField } from "@/registry/components/money-field/money-field";

const TOP_UPS = [1000, 5000, 10000] as const;
const MAX = 500000;
const euros = new Intl.NumberFormat("de-DE", {
	style: "currency",
	currency: "EUR",
	maximumFractionDigits: 0,
});

function MoneyFieldPreview() {
	const [amount, setAmount] = useState(125000);

	return (
		<div className="flex w-full max-w-sm flex-col items-center gap-5">
			<MoneyField
				label="Amount to send"
				currency="EUR"
				locale="de-DE"
				size="display"
				variant="ghost"
				align="center"
				max={MAX}
				value={amount}
				onValueChange={setAmount}
				className="items-center gap-3"
			/>
			<div className="flex items-center gap-2">
				{TOP_UPS.map((step) => (
					<button
						key={step}
						type="button"
						data-slot="money-field-preview-top-up"
						onClick={() =>
							setAmount((current) => Math.min(current + step, MAX))
						}
						className="inline-flex h-8 pointer-coarse:h-10 cursor-pointer items-center rounded-full border border-border bg-background px-3.5 font-medium text-muted-foreground text-xs tabular-nums shadow-xs outline-none transition-[color,background-color,transform] duration-150 hover:bg-muted hover:text-foreground focus-visible:ring-3 focus-visible:ring-ring/50 active:scale-[0.97]"
					>
						+{euros.format(step / 100)}
					</button>
				))}
			</div>
		</div>
	);
}

export default MoneyFieldPreview;
