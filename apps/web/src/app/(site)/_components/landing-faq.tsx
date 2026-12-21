"use client";

import {
	Accordion,
	AccordionContent,
	AccordionItem,
	AccordionTrigger,
} from "@/components/ui/accordion";
import { cn } from "@/lib/utils";
import type { LandingFaqItem } from "./landing-faq-items";
import { HOME_FOCUS, HOME_SECTION } from "./section-header";

declare global {
	interface Window {
		Tkit?: { open: () => void };
	}
}

export default function LandingFaq({ items }: { items: LandingFaqItem[] }) {
	return (
		<section
			aria-labelledby="landing-faq-heading"
			className={cn(
				HOME_SECTION,
				"grid gap-x-12 gap-y-8 lg:grid-cols-[1fr_2fr]",
			)}
		>
			<header>
				<h2
					className="font-semibold text-2xl tracking-tight sm:text-[2rem] sm:leading-10"
					id="landing-faq-heading"
				>
					Questions
				</h2>
				<p className="mt-2 max-w-xs text-base text-muted-foreground leading-relaxed">
					Not covered here?{" "}
					<button
						className={cn(
							"cursor-pointer rounded-sm font-medium text-foreground underline decoration-border underline-offset-4 transition-colors duration-150 hover:decoration-foreground",
							HOME_FOCUS,
						)}
						onClick={() => window.Tkit?.open()}
						type="button"
					>
						Send a message
					</button>
					.
				</p>
			</header>

			{/* hiddenUntilFound keeps closed answers in the HTML, so they match
			    the FAQPage JSON-LD and stay findable with in-page search. */}
			<Accordion
				className="border-y"
				defaultValue={items.slice(0, 1).map((item) => item.id)}
				hiddenUntilFound
			>
				{items.map((faq) => (
					<AccordionItem key={faq.id} value={faq.id}>
						<AccordionTrigger className="py-4 font-medium text-base hover:no-underline">
							{faq.question}
						</AccordionTrigger>
						<AccordionContent className="max-w-[65ch] pb-5 text-base text-muted-foreground leading-relaxed">
							{faq.answer}
						</AccordionContent>
					</AccordionItem>
				))}
			</Accordion>
		</section>
	);
}
