"use client";

import { SparklineStat } from "@/registry/components/sparkline-stat/sparkline-stat";

/** Thirty days of revenue: a steady climb with a soft weekly rhythm. */
const revenue = Array.from({ length: 30 }, (_, day) => {
	const trend = 1180 + day * 21;
	const weekly = Math.sin((day / 7) * Math.PI * 2) * 90;
	const swell = Math.sin(day / 4.3) * 60;
	return Math.round(trend + weekly + swell);
});

const formatDay = new Intl.DateTimeFormat("en-US", {
	month: "short",
	day: "numeric",
	timeZone: "UTC",
});
const usd = new Intl.NumberFormat("en-US", {
	style: "currency",
	currency: "USD",
	maximumFractionDigits: 0,
});

function SparklineStatPreview() {
	return (
		<div className="w-full max-w-[340px] rounded-2xl border border-border/70 bg-background p-5 shadow-[0_1px_2px_rgba(0,0,0,0.04)] dark:border-border/80 dark:bg-card/40 dark:shadow-none">
			<SparklineStat
				label="Revenue"
				data={revenue}
				format={(n) => usd.format(n)}
				formatLabel={(index) => formatDay.format(Date.UTC(2026, 10, 4 + index))}
				caption="Today"
				delta={{ value: 0.124, format: "percent" }}
				height={72}
			/>
		</div>
	);
}

export default SparklineStatPreview;
