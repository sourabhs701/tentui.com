"use client";

import { ArrowRight } from "lucide-react";
import { AnimatePresence, motion } from "motion/react";
import { useState } from "react";

import {
	type CurrencyRates,
	InlineConvert,
	type InlineConvertDetail,
} from "@/registry/components/inline-convert/inline-convert";

/** Sample rates per US dollar, for the demo only. Pass live rates in your app. */
const SAMPLE_RATES: CurrencyRates = {
	USD: 1,
	EUR: 0.95,
	GBP: 0.79,
	INR: 85.1,
	JPY: 157,
};

interface LogEntry {
	id: number;
	from: string;
	to: string;
}

function InlineConvertDemo() {
	const [log, setLog] = useState<LogEntry[]>([]);
	const record = ({ from, to }: InlineConvertDetail) =>
		setLog((entries) =>
			[
				{ id: (entries[0]?.id ?? 0) + 1, from: from.text, to: to.text },
				...entries,
			].slice(0, 3),
		);

	return (
		<div className="flex w-full max-w-xl flex-col gap-6">
			<div className="grid gap-x-5 gap-y-6 sm:grid-cols-2">
				<InlineConvert
					label="Recipe note"
					defaultValue="Preheat the oven to 350 °F"
					description="Units: km, ft 11 in, kg, lb 4 oz, cups, °F, mph."
					onConvert={record}
				/>
				<InlineConvert
					label="Estimate"
					defaultValue="1h30"
					categories={["duration"]}
					description="Durations only: 90m, 1h30, 2.5 h."
					onConvert={record}
				/>
				<InlineConvert
					label="Meeting"
					defaultValue="Sync at 9:30am PST"
					timeZones={["UTC", "Europe/London", "Asia/Tokyo"]}
					description="Into your zone; ↑/↓ for UTC, London, Tokyo."
					onConvert={record}
				/>
				<InlineConvert
					label="Budget"
					defaultValue="Flights: $1,200"
					rates={SAMPLE_RATES}
					currency="EUR"
					categories={["currency"]}
					description="Sample rates, not live: $, €, £, ¥, ₹ or USD, EUR."
					onConvert={record}
				/>
			</div>
			<div className="flex min-h-24 flex-col gap-2 rounded-xl border border-border border-dashed p-3">
				<p className="text-muted-foreground text-xs">
					Accepted conversions (Tab, or tap the suggestion)
				</p>
				<ul aria-label="Accepted conversions" className="flex flex-col gap-1.5">
					<AnimatePresence initial={false}>
						{log.map((entry) => (
							<motion.li
								key={entry.id}
								layout
								initial={{ opacity: 0, y: -6 }}
								animate={{ opacity: 1, y: 0 }}
								exit={{ opacity: 0 }}
								transition={{ type: "spring", stiffness: 500, damping: 40 }}
								className="flex items-center gap-2 text-sm"
							>
								<span className="text-muted-foreground line-through decoration-muted-foreground/40">
									{entry.from}
								</span>
								<ArrowRight
									aria-hidden
									className="size-3.5 text-muted-foreground"
								/>
								<span className="font-medium tabular-nums">{entry.to}</span>
							</motion.li>
						))}
					</AnimatePresence>
				</ul>
				{log.length === 0 ? (
					<p className="text-muted-foreground/70 text-sm">
						Click a field, put the caret at the end, press Tab.
					</p>
				) : null}
			</div>
		</div>
	);
}

export default InlineConvertDemo;
