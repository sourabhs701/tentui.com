"use client";

import { DateScrubField } from "@/registry/components/date-scrub-field/date-scrub-field";

function DateScrubFieldPreview() {
	return (
		<div className="flex flex-col items-start gap-2">
			<span className="px-1 font-medium text-muted-foreground text-xs">
				Release date
			</span>
			<DateScrubField
				label="Release date"
				defaultValue="2026-05-14"
				size="lg"
			/>
		</div>
	);
}

export default DateScrubFieldPreview;
