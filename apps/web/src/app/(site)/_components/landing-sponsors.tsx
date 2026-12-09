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

function OpenSlotCard() {
	return (
		<div className={cn(CARD, "flex-col gap-3")}>
			<span className="font-medium text-base">Become a sponsor</span>
			<span className="flex flex-wrap items-center justify-center gap-2">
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
 * Every sponsor, top bar and feed alike, once each, on the home page above
 * the showcase. Open cards pad the row to a multiple of three while any
 * slot is still free.
 */
function getLandingSlots(): (HeaderSponsor | null)[] {
	const shown = getShownSponsors();
	const sponsors = new Map<string, HeaderSponsor>();
	for (const sponsor of [...shown.header, ...shown.feed]) {
		if (sponsor && !sponsors.has(sponsor.name)) {
			sponsors.set(sponsor.name, sponsor);
		}
	}

	const anyOpen =
		getPlacementAvailability("header").available ||
		getPlacementAvailability("feed").available;
	const filled = [...sponsors.values()];
	if (!anyOpen) return filled;

	const total = Math.max(3, Math.ceil((filled.length + 1) / 3) * 3);
	return [...filled, ...Array<null>(total - filled.length).fill(null)];
}

export function LandingSponsors() {
	const slots = getLandingSlots();
	if (slots.length === 0) return null;
	const lastRowSingle = slots.length % 2 === 1;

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
				{slots.map((sponsor, slot) => (
					<li
						key={sponsor?.name ?? `open-${slot}`}
						className={cn(
							"flex flex-col",
							// On two columns a lone last card fills its row.
							lastRowSingle &&
								slot === slots.length - 1 &&
								"sm:col-span-2 lg:col-span-1",
						)}
					>
						{sponsor ? <SponsorLogoCard sponsor={sponsor} /> : <OpenSlotCard />}
					</li>
				))}
			</ul>
		</section>
	);
}
