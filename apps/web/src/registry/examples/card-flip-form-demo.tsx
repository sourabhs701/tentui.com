"use client";

import { type ReactNode, useState } from "react";

import {
	CardFlipCard,
	CardFlipCvv,
	CardFlipExpiry,
	CardFlipFields,
	CardFlipName,
	CardFlipNumber,
	PaymentCard,
} from "@/registry/components/card-flip-form/card-flip-form";

function Section({ title, children }: { title: string; children: ReactNode }) {
	return (
		<section className="flex w-full flex-col gap-4">
			<p className="font-medium text-muted-foreground text-sm">{title}</p>
			{children}
		</section>
	);
}

const buttonClass =
	"h-9 w-fit cursor-pointer rounded-md border border-input bg-background px-3 font-medium text-sm shadow-xs outline-none transition-[background-color,transform] duration-150 hover:bg-muted focus-visible:ring-3 focus-visible:ring-ring/50 active:scale-[0.98] dark:bg-input/30";

/** The fields inside a form of your own, laid out with the parts. */
function OwnForm() {
	const [saved, setSaved] = useState<string | null>(null);

	return (
		<form
			className="flex flex-col gap-3"
			onSubmit={(event) => {
				event.preventDefault();
				setSaved("Saved. Nothing was sent anywhere.");
			}}
		>
			<CardFlipFields
				autoAdvance
				onValueChange={() => setSaved(null)}
				className="grid gap-x-8 gap-y-1 sm:grid-cols-2"
			>
				<CardFlipCard mask issuer="Fjord" className="max-sm:mb-5" />
				<div className="flex flex-col gap-1">
					<CardFlipNumber placeholder="Try 6011 1111 1111 1117" />
					<CardFlipName />
					<div className="grid grid-cols-2 gap-3">
						<CardFlipExpiry label="Expires" />
						<CardFlipCvv label="Code" />
					</div>
				</div>
			</CardFlipFields>
			<div className="flex items-center gap-3">
				<button type="submit" className={buttonClass}>
					Save card
				</button>
				<p role="status" className="text-muted-foreground text-sm">
					{saved}
				</p>
			</div>
		</form>
	);
}

function SavedCards() {
	const [flipped, setFlipped] = useState(false);

	return (
		<div className="flex flex-col gap-4">
			<div className="grid gap-4 sm:grid-cols-2">
				<PaymentCard
					brand="mastercard"
					last4="4444"
					name="Maya Lindqvist"
					expiry="04/28"
					flipped={flipped}
				/>
				<PaymentCard
					brand="visa"
					last4="1881"
					name="Teo Marchetti"
					expiry="11/30"
					color="#3f5a3c"
					issuer="Field Notes Bank"
					flipped={flipped}
				/>
			</div>
			<button
				type="button"
				aria-pressed={flipped}
				onClick={() => setFlipped((current) => !current)}
				className={buttonClass}
			>
				Show the back
			</button>
		</div>
	);
}

function CardFlipFormDemo() {
	return (
		<div className="flex w-full max-w-2xl flex-col gap-12 py-4">
			<Section title="Your own form and layout, number hidden after typing">
				<OwnForm />
			</Section>
			<Section title="Saved cards, without a form">
				<SavedCards />
			</Section>
		</div>
	);
}

export default CardFlipFormDemo;
