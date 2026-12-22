"use client";

import { useEffect, useRef, useState } from "react";

import {
	InlineConvert,
	type InlineConvertDetail,
} from "@/registry/components/inline-convert/inline-convert";

const EXAMPLES = [
	{ label: "5 ft 11 in", text: "Height: 5 ft 11 in" },
	{ label: "1h30", text: "Estimate: 1h30" },
	{ label: "3pm PST", text: "Call at 3pm PST" },
	{ label: "350 °F", text: "Oven at 350 °F" },
] as const;

function focusAtEnd(field: HTMLInputElement | null) {
	if (!field) return;
	field.focus();
	field.setSelectionRange(field.value.length, field.value.length);
}

interface InlineConvertPreviewProps {
	/** Zone times convert into. Defaults to the visitor's own. */
	timeZone?: string;
	/** Focus the field on mount with the caret at the end (used by the card capture). */
	autoFocus?: boolean;
	onConvert?: (detail: InlineConvertDetail) => void;
}

function InlineConvertPreview({
	timeZone,
	autoFocus = false,
	onConvert,
}: InlineConvertPreviewProps) {
	const [value, setValue] = useState("Long run: 21.1 km");
	const input = useRef<HTMLInputElement>(null);
	const caretToEnd = useRef(false);

	useEffect(() => {
		if (autoFocus) focusAtEnd(input.current);
	}, [autoFocus]);

	// Puts the caret after a picked example once React has written it.
	// biome-ignore lint/correctness/useExhaustiveDependencies: runs after each value change.
	useEffect(() => {
		if (!caretToEnd.current) return;
		caretToEnd.current = false;
		focusAtEnd(input.current);
	}, [value]);

	return (
		<div className="flex w-full max-w-sm flex-col gap-3">
			<InlineConvert
				ref={input}
				label="Training note"
				value={value}
				onValueChange={setValue}
				onConvert={onConvert}
				timeZone={timeZone}
			/>
			<div className="flex flex-wrap gap-1.5">
				{EXAMPLES.map((example) => (
					<button
						key={example.label}
						type="button"
						data-slot="inline-convert-preview-example"
						onClick={() => {
							caretToEnd.current = true;
							setValue(example.text);
						}}
						className="inline-flex h-7 pointer-coarse:h-9 cursor-pointer items-center rounded-full border border-border border-dashed px-2.5 text-muted-foreground text-xs outline-none transition-[color,background-color,border-color,transform] duration-150 hover:border-solid hover:bg-muted hover:text-foreground focus-visible:ring-3 focus-visible:ring-ring/50 active:scale-[0.97]"
					>
						{example.label}
					</button>
				))}
			</div>
		</div>
	);
}

export default InlineConvertPreview;
