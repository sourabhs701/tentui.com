"use client";

import { useEffect, useRef } from "react";

import {
	NaturalDateField,
	type NaturalDateFieldHandle,
} from "@/registry/components/natural-date-field/natural-date-field";

const SUGGESTIONS = ["tomorrow 9am", "in 2 weeks", "next Tuesday 3pm"] as const;

function NaturalDateFieldPreview({ referenceDate }: { referenceDate?: Date }) {
	const field = useRef<NaturalDateFieldHandle>(null);

	// Opens on a phrase already read, so the chip shows at a glance.
	useEffect(() => {
		field.current?.setPhrase("next Tuesday 3pm", { commit: true });
	}, []);

	return (
		<div className="flex w-full max-w-sm flex-col gap-3">
			<NaturalDateField
				ref={field}
				label="Remind me"
				referenceDate={referenceDate}
				minDate={referenceDate ?? new Date()}
			/>
			<div className="flex flex-wrap gap-1.5">
				{SUGGESTIONS.map((phrase) => (
					<button
						key={phrase}
						type="button"
						data-slot="natural-date-field-preview-suggestion"
						onClick={() => field.current?.setPhrase(phrase, { commit: true })}
						className="inline-flex h-7 pointer-coarse:h-9 cursor-pointer items-center rounded-full border border-border border-dashed px-2.5 text-muted-foreground text-xs outline-none transition-[color,background-color,border-color,transform] duration-150 hover:border-solid hover:bg-muted hover:text-foreground focus-visible:ring-3 focus-visible:ring-ring/50 active:scale-[0.97]"
					>
						{phrase}
					</button>
				))}
			</div>
		</div>
	);
}

export default NaturalDateFieldPreview;
