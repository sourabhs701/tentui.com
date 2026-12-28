"use client";

import {
	CardFlipCard,
	CardFlipCvv,
	CardFlipExpiry,
	CardFlipFields,
	CardFlipNumber,
} from "@/registry/components/card-flip-form/card-flip-form";

/**
 * Deterministic 4:3 capture scene for the /components index card. The name
 * field is left out, so the card can be large and the rest still fits.
 */
export function CardFlipFormCapture() {
	return (
		<CardFlipFields
			className="w-64 gap-0 [&_[data-slot=card-flip-message]]:hidden"
			defaultValue={{
				number: "4242424242424242",
				name: "Maya Lindqvist",
				expiry: "09/29",
			}}
		>
			<CardFlipCard issuer="Northbank" className="mb-4" />
			<CardFlipNumber hideLabel inputClassName="md:text-sm h-8" />
			<div className="mt-2 grid grid-cols-2 gap-2">
				<CardFlipExpiry hideLabel inputClassName="h-8" />
				<CardFlipCvv hideLabel inputClassName="h-8" placeholder="CVV" />
			</div>
		</CardFlipFields>
	);
}
