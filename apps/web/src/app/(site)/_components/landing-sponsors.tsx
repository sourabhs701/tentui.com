import Image from "next/image";
import {
	getShownSponsors,
	type HeaderSponsor,
	SPONSOR_X_URL,
	sponsorHref,
	sponsorMailto,
	sponsorRel,
} from "@/config/sponsor";
import { cn } from "@/lib/utils";
import { HOME_FOCUS } from "./section-header";

function SponsorMark({ sponsor }: { sponsor: HeaderSponsor }) {
	return (
		<a
			href={sponsorHref(sponsor.href)}
			target="_blank"
			rel={sponsorRel(sponsor)}
			aria-label={`Sponsor: ${sponsor.name}`}
			className={cn(
				"flex h-11 items-center gap-2 rounded-md font-medium text-[15px] text-foreground/80 tracking-tight transition-colors duration-150 hover:text-foreground sm:h-9",
				HOME_FOCUS,
			)}
		>
			<Image
				src={sponsor.logoSrc}
				alt=""
				width={20}
				height={20}
				unoptimized
				draggable={false}
				className={cn(
					"size-5 object-contain",
					sponsor.logoDarkSrc && "dark:hidden",
				)}
			/>
			{sponsor.logoDarkSrc ? (
				<Image
					src={sponsor.logoDarkSrc}
					alt=""
					width={20}
					height={20}
					unoptimized
					draggable={false}
					className="hidden size-5 object-contain dark:block"
				/>
			) : null}
			{sponsor.name}
		</a>
	);
}

const CONTACT_LINK = cn(
	"inline-flex h-11 items-center rounded-sm font-medium text-foreground underline decoration-border underline-offset-4 transition-colors duration-150 hover:decoration-foreground sm:h-9",
	HOME_FOCUS,
);

/**
 * Every sponsor, top bar and feed alike, once each, on the home page above
 * the showcase, followed by exactly one "sponsor this" line (TNT-292).
 */
function getLandingSponsors(): HeaderSponsor[] {
	const shown = getShownSponsors();
	const sponsors = new Map<string, HeaderSponsor>();
	for (const sponsor of [...shown.header, ...shown.feed]) {
		if (sponsor && !sponsors.has(sponsor.name)) {
			sponsors.set(sponsor.name, sponsor);
		}
	}
	return [...sponsors.values()];
}

/**
 * One quiet strip between two hairlines: label, marks, and the way to book a
 * slot. It wraps, so any number of sponsors fits without layout rules.
 */
export function LandingSponsors() {
	const sponsors = getLandingSponsors();

	return (
		<section
			aria-labelledby="landing-sponsors-heading"
			className="site-container mt-16 sm:mt-20"
		>
			<div className="flex flex-col gap-x-10 gap-y-1 border-y py-4 text-sm lg:flex-row lg:items-center">
				<h2
					id="landing-sponsors-heading"
					className="shrink-0 text-muted-foreground"
				>
					Sponsors
				</h2>

				{sponsors.length > 0 ? (
					<ul className="flex min-w-0 flex-wrap items-center gap-x-8">
						{sponsors.map((sponsor) => (
							<li key={sponsor.name}>
								<SponsorMark sponsor={sponsor} />
							</li>
						))}
					</ul>
				) : null}

				<p className="flex shrink-0 flex-wrap items-center gap-x-1.5 text-muted-foreground lg:ml-auto">
					Your logo here:
					<a href={sponsorMailto()} className={CONTACT_LINK}>
						email
					</a>
					or
					<a
						href={SPONSOR_X_URL}
						target="_blank"
						rel="noopener noreferrer"
						className={CONTACT_LINK}
					>
						DM on X
					</a>
				</p>
			</div>
		</section>
	);
}
