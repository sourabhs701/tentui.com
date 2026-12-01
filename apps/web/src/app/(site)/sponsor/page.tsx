import { MailIcon } from "lucide-react";
import type { Metadata } from "next";

import { SITE_INFO } from "@/config/site";
import {
	getPlacementAvailability,
	SPONSOR_EMAIL,
	SPONSOR_PLACEMENT_IDS,
	SPONSOR_PLACEMENTS,
	sponsorMailto,
} from "@/config/sponsor";
import { breadcrumbJsonLd, JsonLdScript } from "@/lib/json-ld";
import { cn } from "@/lib/utils";

import { SoftButton } from "../_components/soft-button";

import { CopyAddressButton } from "./_components/copy-address-button";

export const dynamic = "force-static";
export const revalidate = false;

const TITLE = "Sponsor";
const DESCRIPTION =
	"Book the bar at the top of every TentUI page, or a card in the components feed. Billed monthly, cancel any time.";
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

const mailto = sponsorMailto();

export default function SponsorPage() {
	return (
		<div className="relative isolate overflow-hidden bg-background text-foreground">
			<JsonLdScript
				data={breadcrumbJsonLd([
					{ name: "Home", href: "/" },
					{ name: "Sponsor", href: "/sponsor" },
				])}
			/>
			<section className="w-full px-4 pt-12 pb-24 sm:px-6 lg:px-8">
				<div className="mx-auto max-w-6xl">
					<h1 className="max-w-4xl font-medium text-5xl text-foreground leading-[1.05] tracking-tight sm:text-7xl">
						Sponsor TentUI
					</h1>
					<p className="mt-6 max-w-2xl text-lg text-muted-foreground sm:text-xl">
						TentUI is a library of production-ready React components and blocks
						for shadcn/ui. Designers and developers come here when they are
						choosing what to build next. A sponsorship puts your product in
						front of them, right where they look for components.
					</p>

					<div className="mt-12 max-w-2xl rounded-[21px] border bg-muted p-0.5">
						<div className="rounded-[19px] border bg-background p-4 sm:p-6">
							<h2 className="font-bold text-xl tracking-tight sm:text-2xl">
								Where your brand shows
							</h2>
							<div className="mt-5 flex flex-col gap-3 rounded-2xl border bg-muted/40 p-3 sm:p-4">
								<div className="flex gap-4">
									<TopBarDiagram />
									<div className="min-w-0">
										<h3 className="font-semibold tracking-tight">Top bar</h3>
										<p className="mt-1 text-muted-foreground text-sm leading-relaxed sm:text-base">
											Your logo in the bar at the top of every page, beside up
											to two other sponsors. It links to your site.
										</p>
									</div>
								</div>
								<div className="flex gap-4">
									<FeedCardDiagram />
									<div className="min-w-0">
										<h3 className="font-semibold tracking-tight">Feed card</h3>
										<p className="mt-1 text-muted-foreground text-sm leading-relaxed sm:text-base">
											Your image or video mixed into the top rows of the
											components page, one of three sponsor cards. It rotates
											across positions with a small Sponsored tag.
										</p>
									</div>
								</div>
							</div>
							<p className="mt-4 text-muted-foreground text-sm leading-relaxed sm:text-base">
								Every link carries{" "}
								<span className="font-semibold text-foreground">
									ref=tentui.com
								</span>
								, so you see the visits we send in your own analytics.
							</p>
						</div>
					</div>

					<div className="mt-6 max-w-2xl rounded-[21px] border bg-muted p-0.5">
						<div className="rounded-[19px] border bg-background px-4 py-5 sm:px-6 sm:py-6">
							<h2 className="font-bold text-xl tracking-tight sm:text-2xl">
								Book a slot
							</h2>
							<p className="mt-2 max-w-lg font-medium text-muted-foreground text-sm sm:text-base">
								Pick a placement and send us an email with your product link and
								logo. Billed monthly, cancel any time.
							</p>
						</div>
						<ul className="divide-y">
							{SPONSOR_PLACEMENT_IDS.map((id) => {
								const info = SPONSOR_PLACEMENTS[id];
								const { total, remaining, available } =
									getPlacementAvailability(id);

								return (
									<li
										key={id}
										className="flex flex-wrap items-center gap-x-4 gap-y-3 px-4 py-4 sm:px-5"
									>
										<div className="min-w-0 flex-1">
											<p className="flex items-center gap-2 font-semibold tracking-tight">
												{info.label}
												<span
													className={cn(
														"rounded-full border px-1.5 py-px font-medium text-[11px]",
														available
															? "border-emerald-500/30 bg-emerald-500/10 text-emerald-700 dark:text-emerald-400"
															: "text-muted-foreground",
													)}
												>
													{available
														? `${remaining} of ${total} open`
														: "Booked"}
												</span>
											</p>
											<p className="mt-1 text-muted-foreground text-sm">
												{info.summary}
											</p>
										</div>
										<p className="font-semibold tabular-nums tracking-tight">
											${info.price}
											<span className="font-medium text-muted-foreground text-sm">
												{" "}
												/ month
											</span>
										</p>
										{available ? (
											<SoftButton href={sponsorMailto(id)} size="sm">
												<MailIcon className="size-3.5" />
												Email to book
											</SoftButton>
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
									</li>
								);
							})}
						</ul>
					</div>

					<div className="mt-6 flex max-w-2xl flex-wrap items-center justify-between gap-3 px-1">
						<p className="text-muted-foreground text-sm">
							Or email{" "}
							<a
								href={mailto}
								className="font-medium text-foreground hover:underline"
							>
								{SPONSOR_EMAIL}
							</a>{" "}
							directly.
						</p>
						<CopyAddressButton email={SPONSOR_EMAIL} />
					</div>
				</div>
			</section>
		</div>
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
				<span className="size-3.5 rounded-[4px] bg-foreground ring-2 ring-foreground/15" />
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
								? "h-3.5 rounded-[4px] bg-foreground ring-2 ring-foreground/15"
								: "h-3.5 rounded-[4px] bg-muted"
						}
					/>
				))}
			</div>
		</div>
	);
}
