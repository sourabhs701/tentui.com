import { ArrowUpRight, Mail } from "lucide-react";
import Image from "next/image";
import { XIcon } from "@/components/icons";
import {
	getPlacementAvailability,
	getShownSponsors,
	type HeaderSponsor,
	SPONSOR_X_URL,
	sponsorHref,
	sponsorMailto,
	sponsorRel,
} from "@/config/sponsor";
import { cn } from "@/lib/utils";

const CARD =
	"relative flex h-36 items-center justify-center overflow-hidden rounded-3xl border bg-muted/50 px-6 sm:h-44";
const FOCUS =
	"focus-visible:outline-2 focus-visible:outline-ring focus-visible:outline-offset-2";

function SponsorLogoCard({ sponsor }: { sponsor: HeaderSponsor }) {
	return (
		<a
			href={sponsorHref(sponsor.href)}
			target="_blank"
			rel={sponsorRel(sponsor)}
			aria-label={`Sponsor: ${sponsor.name}`}
			className={cn(
				CARD,
				"group transition-colors duration-200 hover:border-foreground/20 hover:bg-muted",
				FOCUS,
			)}
		>
			<span className="flex items-center gap-3 transition-transform duration-300 ease-out group-hover:scale-[1.03] motion-reduce:transform-none">
				<Image
					src={sponsor.logoSrc}
					alt=""
					width={32}
					height={32}
					unoptimized
					draggable={false}
					className={cn(
						"size-8 object-contain",
						sponsor.logoDarkSrc && "dark:hidden",
					)}
				/>
				{sponsor.logoDarkSrc ? (
					<Image
						src={sponsor.logoDarkSrc}
						alt=""
						width={32}
						height={32}
						unoptimized
						draggable={false}
						className="hidden size-8 object-contain dark:block"
					/>
				) : null}
				<span className="font-medium text-2xl tracking-tight">
					{sponsor.name}
				</span>
			</span>
			<ArrowUpRight
				aria-hidden="true"
				className="absolute top-4 right-4 size-4 text-muted-foreground opacity-0 transition-[opacity,transform] duration-200 group-hover:translate-x-0.5 group-hover:-translate-y-0.5 group-hover:opacity-100 group-focus-visible:opacity-100 motion-reduce:transform-none"
			/>
		</a>
	);
}

const CONTACT_LINK = cn(
	"inline-flex items-center gap-1.5 rounded-full border bg-background px-3 py-1 font-medium text-foreground text-xs transition-colors hover:border-foreground/25 hover:bg-accent",
	FOCUS,
);

function OpenSlotCard({ className }: { className?: string }) {
	return (
		<div
			className={cn(
				CARD,
				"flex-col gap-4 border-dashed bg-muted/20 text-center",
				className,
			)}
		>
			<span className="flex flex-col gap-1">
				<span className="font-medium text-base">Become a sponsor</span>
				<span className="text-muted-foreground text-sm">
					Put your product in front of developers browsing TentUI.
				</span>
			</span>
			<span className="flex shrink-0 flex-wrap items-center justify-center gap-2">
				<a href={sponsorMailto()} className={CONTACT_LINK}>
					<Mail aria-hidden="true" className="size-3.5" />
					Email
				</a>
				<a
					href={SPONSOR_X_URL}
					target="_blank"
					rel="noopener noreferrer"
					className={CONTACT_LINK}
				>
					<XIcon aria-hidden="true" className="size-3" />
					DM on X
				</a>
			</span>
		</div>
	);
}

/**
 * The open-slot card spans whatever is left of its row, so the grid always
 * ends flush. Indexed by the sponsor count modulo the column count: on two
 * columns it takes the full row after an even count, on three it takes the
 * one, two or three remaining columns. Once it spans two or more columns it
 * reads as a banner (copy left, links right). Literal classes so Tailwind
 * can see them.
 */
const CTA_SPAN_SM = ["sm:col-span-2", "sm:col-span-1"] as const;
const CTA_SPAN_LG = [
	"lg:col-span-3",
	"lg:col-span-2",
	"lg:col-span-1",
] as const;
const CTA_LAYOUT_SM = [
	"sm:flex-row sm:justify-between sm:px-10 sm:text-left",
	"",
] as const;
const CTA_LAYOUT_LG = [
	"lg:flex-row lg:justify-between lg:px-10 lg:text-left",
	"lg:flex-row lg:justify-between lg:px-10 lg:text-left",
	"lg:flex-col lg:justify-center lg:px-6 lg:text-center",
] as const;

/**
 * Every sponsor, top bar and feed alike, once each, on the home page above
 * the showcase, followed by a single "Become a sponsor" card while any slot
 * is still free.
 */
function getLandingSponsors(): {
	sponsors: HeaderSponsor[];
	hasOpenSlot: boolean;
} {
	const shown = getShownSponsors();
	const sponsors = new Map<string, HeaderSponsor>();
	for (const sponsor of [...shown.header, ...shown.feed]) {
		if (sponsor && !sponsors.has(sponsor.name)) {
			sponsors.set(sponsor.name, sponsor);
		}
	}

	const hasOpenSlot =
		getPlacementAvailability("header").available ||
		getPlacementAvailability("feed").available;
	return { sponsors: [...sponsors.values()], hasOpenSlot };
}

export function LandingSponsors() {
	const { sponsors, hasOpenSlot } = getLandingSponsors();
	if (sponsors.length === 0 && !hasOpenSlot) return null;
	const count = sponsors.length;
	// Without the open-slot card, a lone last sponsor fills its two-column row.
	const lastRowSingle = !hasOpenSlot && count % 2 === 1;

	return (
		<section
			aria-labelledby="landing-sponsors-heading"
			className="mx-auto w-full max-w-6xl px-1 pt-20 md:pt-28"
		>
			<h2
				id="landing-sponsors-heading"
				className="text-center font-bold text-2xl tracking-tight sm:text-3xl md:text-4xl"
			>
				Sponsors
			</h2>

			<ul className="mt-10 grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3">
				{sponsors.map((sponsor, index) => (
					<li
						key={sponsor.name}
						className={cn(
							"flex flex-col",
							lastRowSingle &&
								index === count - 1 &&
								"sm:col-span-2 lg:col-span-1",
						)}
					>
						<SponsorLogoCard sponsor={sponsor} />
					</li>
				))}
				{hasOpenSlot ? (
					<li
						className={cn(
							"flex flex-col",
							CTA_SPAN_SM[count % 2],
							CTA_SPAN_LG[count % 3],
						)}
					>
						<OpenSlotCard
							className={cn(CTA_LAYOUT_SM[count % 2], CTA_LAYOUT_LG[count % 3])}
						/>
					</li>
				) : null}
			</ul>
		</section>
	);
}
