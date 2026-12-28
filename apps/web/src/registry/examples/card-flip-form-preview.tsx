"use client";

import { useState } from "react";

import {
	type CardDetails,
	CardFlipForm,
} from "@/registry/components/card-flip-form/card-flip-form";

/** Public test numbers. They pass the checks and can't be charged. */
const testCards = [
	{ label: "Visa", number: "4242424242424242", cvv: "123" },
	{ label: "Mastercard", number: "5555555555554444", cvv: "123" },
	{ label: "Amex", number: "378282246310005", cvv: "1234" },
];

function CardFlipFormPreview() {
	const [card, setCard] = useState<CardDetails>({
		number: testCards[0].number,
		name: "Maya Lindqvist",
		expiry: "09/29",
		cvv: "",
	});

	return (
		<div className="flex w-full max-w-88 flex-col gap-5">
			<CardFlipForm
				issuer="Northbank"
				submitLabel="Pay $48.00"
				value={card}
				onValueChange={setCard}
			/>
			<div className="flex flex-wrap items-center justify-center gap-x-1 text-muted-foreground text-sm">
				<span>Test cards:</span>
				{testCards.map(({ label, number, cvv }) => (
					<button
						key={label}
						type="button"
						onClick={() => setCard((current) => ({ ...current, number, cvv }))}
						className="h-8 cursor-pointer rounded-md px-1.5 font-medium text-foreground underline decoration-border underline-offset-4 outline-none transition-colors hover:decoration-foreground focus-visible:ring-3 focus-visible:ring-ring/50"
					>
						{label}
					</button>
				))}
			</div>
		</div>
	);
}

export default CardFlipFormPreview;
