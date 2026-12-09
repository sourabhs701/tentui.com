import { CheckIcon, MailIcon, PlusIcon } from "lucide-react";
import type { Metadata } from "next";
import Image from "next/image";
import type { ReactNode } from "react";
import { XIcon } from "@/components/icons";
import { SITE_INFO } from "@/config/site";
import {
	getPlacementAvailability,
	getShownSponsors,
	type HeaderSponsor,
	SPONSOR_EMAIL,
	SPONSOR_PLACEMENTS,
	SPONSOR_X_HANDLE,
	SPONSOR_X_URL,
	type SponsorPlacement,
	sponsorHref,
	sponsorMailto,
	sponsorRel,
} from "@/config/sponsor";
import { components } from "@/lib/components";
import { breadcrumbJsonLd, JsonLdScript } from "@/lib/json-ld";
import { cn } from "@/lib/utils";
import blocks from "@/registry/__blocks__.json";

import { SoftButton } from "../_components/soft-button";

import { CopyAddressButton } from "./_components/copy-address-button";

export const dynamic = "force-static";
export const revalidate = false;

const TITLE = "Sponsor";
const DESCRIPTION =
	"Book the bar at the top of every TentUI page, or a card in the components feed. Email or DM on X to book.";
const OG_IMAGE = `/og/simple?title=${encodeURIComponent("Sponsor TentUI")}&description=${encodeURIComponent(DESCRIPTION)}`;

export const metadata: Metadata = {
	title: TITLE,
	description: DESCRIPTION,
	alternates: { canonical: "/sponsor" },
	openGraph: {
		title: `Sponsor — ${SITE_INFO.name}`,
		description: DESCRIPTION,
		url: "/sponsor",
		type: "website",
		images: [
			{ url: OG_IMAGE, width: 1200, height: 630, alt: "Sponsor TentUI" },
		],
	},
	twitter: {
		card: "summary_large_image",
		title: `Sponsor — ${SITE_INFO.name}`,
		description: DESCRIPTION,
		images: [OG_IMAGE],
	},
};

const FOCUS =
	"focus-visible:outline-2 focus-visible:outline-ring focus-visible:outline-offset-2";
const TILE = "rounded-2xl border bg-muted/50";

const STATS = [
	{ value: `${components.length}+`, label: "Animated components" },
	{ value: `${blocks.length}`, label: "Landing-page blocks" },
	{ value: "4k", label: "Page views per month" },
	{ value: "Free", label: "For any project you build" },
];

type PlacementDetails = {
	id: SponsorPlacement;
	badge?: string;
	visual: ReactNode;
	perks: string[];
};

const PLACEMENTS: PlacementDetails[] = [
	{
		id: "header",
		badge: "On every page",
		visual: <TopBarDiagram />,
		perks: [
			"Your logo in the bar at the top of every page",
			"Your logo in the sponsor row on the home page",
			"Shared with at most two other sponsors",
			"Light and dark logo versions",
			"Links to your site with ref=tentui.com",
		],
	},
	{
		id: "feed",
		visual: <FeedCardDiagram />,
		perks: [
			"An image or looping video card in /components",
			"Your logo in the sponsor row on the home page",
			"Rotates through the top rows with a small Sponsored tag",
			"Links to your site with ref=tentui.com",
		],
	},
];

export default function SponsorPage() {
	const shown = getShownSponsors();
	const headerOpen = SPONSOR_PLACEMENTS.header.slots - shown.header.length;

	return (
		<div className="relative isolate overflow-hidden bg-background text-foreground">
			<JsonLdScript
				data={breadcrumbJsonLd([
					{ name: "Home", href: "/" },
					{ name: "Sponsor", href: "/sponsor" },
				])}
			/>

			<div className="mx-auto w-full max-w-6xl px-4 pt-6 pb-24 sm:px-6 lg:px-8">
				{/* Hero */}
				<section className="relative isolate flex min-h-96 flex-col items-center justify-center overflow-hidden rounded-[28px] border bg-muted/40 px-6 py-20 text-center sm:min-h-112">
					<div
						aria-hidden
						className="mask-radial-from-30% mask-radial-at-center absolute inset-0 -z-10 bg-[radial-gradient(var(--color-border)_1px,transparent_1px)] bg-size-[18px_18px]"
					/>
					<h1 className="font-semibold text-5xl tracking-tight sm:text-7xl">
						Sponsor TentUI
					</h1>
					<p className="mt-5 max-w-xl text-balance text-base text-muted-foreground sm:text-lg">
						Put your product in front of the developers and designers.
					</p>
					<div className="mt-10 flex flex-wrap items-center justify-center gap-3">
						<SoftButton href={sponsorMailto()}>
							<MailIcon className="size-4" />
							Email to sponsor
						</SoftButton>
						<SoftButton
							href={SPONSOR_X_URL}
							variant="outline"
							target="_blank"
							rel="noopener noreferrer"
						>
							<XIcon className="size-3.5" />
							DM on X
						</SoftButton>
					</div>
				</section>

				{/* Stats */}
				<ul className="mt-16 grid grid-cols-2 gap-3 lg:grid-cols-4">
					{STATS.map((stat) => (
						<li
							key={stat.label}
							className={cn(TILE, "px-4 py-6 text-center sm:py-8")}
						>
							<p className="font-semibold text-3xl tracking-tight sm:text-4xl">
								{stat.value}
							</p>
							<p className="mt-1.5 text-muted-foreground text-xs sm:text-sm">
								{stat.label}
							</p>
						</li>
					))}
					<li
						className={cn(
							TILE,
							"col-span-2 flex flex-col items-center justify-center gap-3 px-4 py-6 sm:flex-row sm:gap-5 lg:col-span-4",
						)}
					>
						<p className="text-center text-muted-foreground sm:text-left">
							<span className="font-semibold text-foreground">
								New users every month
							</span>
						</p>
						<a
							href="https://openpanel.dev"
							target="_blank"
							rel="noopener noreferrer"
							// The badge only has white text. A dark color-scheme on the
							// iframe keeps it from painting a light canvas behind that
							// text on the light theme, and the chip backs it.
							className={cn(
								"inline-block overflow-hidden rounded-lg bg-zinc-900 ring-1 ring-black/10 dark:ring-white/10",
								FOCUS,
							)}
						>
							<iframe
								src="https://op.srb.codes/widget/badge?shareId=lpoGSD"
								title="OpenPanel Analytics Badge"
								width={250}
								height={48}
								loading="lazy"
								tabIndex={-1}
								className="pointer-events-none block overflow-hidden border-0 [color-scheme:dark]"
							/>
						</a>
					</li>
				</ul>

				{/* Current sponsors */}
				<section aria-labelledby="sponsors-now" className="mt-24">
					<h2
						id="sponsors-now"
						className="text-center font-bold text-2xl tracking-tight sm:text-3xl"
					>
						Our sponsors
					</h2>
					<p className="mx-auto mt-3 max-w-md text-balance text-center text-muted-foreground text-sm sm:text-base">
						Every sponsor, whichever placement, is also shown on the{" "}
						<a
							href="/#landing-sponsors-heading"
							className={cn(
								"rounded-sm font-medium text-foreground underline decoration-border underline-offset-4 hover:decoration-foreground",
								FOCUS,
							)}
						>
							TentUI home page
						</a>
						.
					</p>

					<SponsorGroup label={SPONSOR_PLACEMENTS.header.label}>
						{shown.header.map((sponsor) => (
							<SponsorTile key={sponsor.name} sponsor={sponsor} />
						))}
						{Array.from({ length: headerOpen }, (_, index) => (
							<OpenTile key={index} placement="header" />
						))}
					</SponsorGroup>

					<SponsorGroup label={SPONSOR_PLACEMENTS.feed.label}>
						{shown.feed.map((sponsor, index) =>
							sponsor ? (
								<SponsorTile key={sponsor.name} sponsor={sponsor} />
							) : (
								<OpenTile key={index} placement="feed" />
							),
						)}
					</SponsorGroup>
				</section>

				{/* Placements */}
				<section
					id="placements"
					aria-labelledby="placements-heading"
					className="mt-28 scroll-mt-24"
				>
					<header className="mx-auto max-w-xl text-center">
						<h2
							id="placements-heading"
							className="text-balance font-bold text-3xl tracking-tight sm:text-4xl"
						>
							Pick a placement
						</h2>
						<p className="mt-3 text-balance text-muted-foreground text-sm sm:text-base">
							Send your product link and logo by email or DM on X to book a
							slot.
						</p>
					</header>

					<ul className="mt-12 grid gap-3 md:grid-cols-2">
						{PLACEMENTS.map((placement) => (
							<PlacementCard key={placement.id} placement={placement} />
						))}
					</ul>
				</section>

				{/* Contact */}
				<section className="mt-16 flex flex-wrap items-center justify-between gap-4 rounded-2xl border border-dashed px-5 py-4">
					<p className="text-muted-foreground text-sm">
						Questions first? Email{" "}
						<a
							href={sponsorMailto()}
							className={cn(
								"rounded-sm font-medium text-foreground hover:underline",
								FOCUS,
							)}
						>
							{SPONSOR_EMAIL}
						</a>{" "}
						or DM{" "}
						<a
							href={SPONSOR_X_URL}
							target="_blank"
							rel="noopener noreferrer"
							className={cn(
								"rounded-sm font-medium text-foreground hover:underline",
								FOCUS,
							)}
						>
							{SPONSOR_X_HANDLE}
						</a>{" "}
						on X.
					</p>
					<CopyAddressButton email={SPONSOR_EMAIL} />
				</section>
			</div>
		</div>
	);
}

function SponsorGroup({
	label,
	children,
}: {
	label: string;
	children: ReactNode;
}) {
	return (
		<div className="mt-10">
			<h3 className="text-center font-mono text-muted-foreground text-xs uppercase tracking-[0.2em]">
				{label}
			</h3>
			<ul className="mt-4 grid grid-cols-1 gap-3 sm:grid-cols-3">{children}</ul>
		</div>
	);
}

function SponsorTile({ sponsor }: { sponsor: HeaderSponsor }) {
	return (
		<li className="flex">
			<a
				href={sponsorHref(sponsor.href)}
				target="_blank"
				rel={sponsorRel(sponsor)}
				className={cn(
					TILE,
					"group flex h-28 w-full items-center justify-center gap-3 transition-colors hover:border-foreground/20 hover:bg-muted",
					FOCUS,
				)}
			>
				<Image
					src={sponsor.logoSrc}
					alt=""
					width={28}
					height={28}
					unoptimized
					className={cn(
						"size-7 object-contain",
						sponsor.logoDarkSrc && "dark:hidden",
					)}
				/>
				{sponsor.logoDarkSrc ? (
					<Image
						src={sponsor.logoDarkSrc}
						alt=""
						width={28}
						height={28}
						unoptimized
						className="hidden size-7 object-contain dark:block"
					/>
				) : null}
				<span className="font-medium text-xl tracking-tight">
					{sponsor.name}
				</span>
			</a>
		</li>
	);
}

function OpenTile({ placement }: { placement: SponsorPlacement }) {
	return (
		<li className="flex">
			<a
				href={sponsorMailto(placement)}
				aria-label={`Book a ${SPONSOR_PLACEMENTS[placement].label} slot by email`}
				className={cn(
					"group flex h-28 w-full items-center justify-center gap-2 rounded-2xl border border-dashed text-muted-foreground text-sm transition-colors hover:border-foreground/30 hover:bg-muted/50 hover:text-foreground",
					FOCUS,
				)}
			>
				<PlusIcon className="size-3.5 transition-transform duration-200 group-hover:rotate-90 motion-reduce:transition-none" />
				Your logo here
			</a>
		</li>
	);
}

function PlacementCard({ placement }: { placement: PlacementDetails }) {
	const info = SPONSOR_PLACEMENTS[placement.id];
	const { available } = getPlacementAvailability(placement.id);

	return (
		<li className="flex rounded-[21px] border bg-muted p-0.5">
			<div className="flex w-full flex-col rounded-[19px] border bg-background p-6">
				<div className="flex items-start justify-between gap-4">
					{placement.visual}
					{placement.badge ? (
						<span className="shrink-0 rounded-full bg-primary/10 px-2 py-0.5 font-medium text-[11px] text-primary">
							{placement.badge}
						</span>
					) : null}
				</div>

				<h3 className="mt-6 font-semibold text-xl tracking-tight">
					{info.label}
				</h3>
				<p className="mt-1 text-muted-foreground text-sm">{info.summary}</p>

				<ul className="mt-5 flex-1 space-y-2.5 border-t pt-5 text-sm">
					{placement.perks.map((perk) => (
						<li key={perk} className="flex gap-2.5">
							<CheckIcon className="mt-0.5 size-4 shrink-0 text-primary" />
							<span>{perk}</span>
						</li>
					))}
				</ul>

				<div className="mt-8 flex flex-wrap gap-3">
					{available ? (
						<>
							<SoftButton href={sponsorMailto(placement.id)} size="sm">
								<MailIcon className="size-3.5" />
								Email to book
							</SoftButton>
							<SoftButton
								href={SPONSOR_X_URL}
								variant="outline"
								size="sm"
								target="_blank"
								rel="noopener noreferrer"
							>
								<XIcon className="size-3" />
								DM on X
							</SoftButton>
						</>
					) : (
						<SoftButton
							type="button"
							size="sm"
							disabled
							className="disabled:pointer-events-none disabled:opacity-50"
						>
							Booked
						</SoftButton>
					)}
				</div>
			</div>
		</li>
	);
}

function TopBarDiagram() {
	return (
		<div
			aria-hidden
			className="w-[108px] shrink-0 self-start rounded-2xl border bg-background p-1.5"
		>
			<div className="flex items-center gap-1 rounded-lg bg-muted px-1 py-1">
				<span className="size-2 rounded-[2px] bg-foreground/80" />
				<span className="h-1 flex-1 rounded-full bg-background" />
				<span className="size-3.5 rounded-[4px] bg-primary ring-2 ring-primary/20" />
			</div>
			<div className="mt-1.5 grid grid-cols-3 gap-1 px-0.5">
				{["a", "b", "c", "d", "e", "f"].map((id) => (
					<span key={id} className="h-3.5 rounded-[4px] bg-muted" />
				))}
			</div>
		</div>
	);
}

function FeedCardDiagram() {
	return (
		<div
			aria-hidden
			className="w-[108px] shrink-0 self-start rounded-2xl border bg-background p-1.5"
		>
			<div className="flex items-center gap-1 rounded-lg bg-muted px-1 py-1">
				<span className="size-2 rounded-[2px] bg-foreground/80" />
				<span className="h-1 flex-1 rounded-full bg-background" />
				<span className="size-3.5 rounded-[4px] bg-background" />
			</div>
			<div className="mt-1.5 grid grid-cols-3 gap-1 px-0.5">
				{["a", "b", "c", "d", "e", "f"].map((id) => (
					<span
						key={id}
						className={
							id === "b"
								? "h-3.5 rounded-[4px] bg-primary ring-2 ring-primary/20"
								: "h-3.5 rounded-[4px] bg-muted"
						}
					/>
				))}
			</div>
		</div>
	);
}
