"use client";

import { Button } from "@tentui.com/ui/components/button";
import {
	Tooltip,
	TooltipContent,
	TooltipTrigger,
} from "@tentui.com/ui/components/tooltip";
import { ImageIcon } from "lucide-react";
import type { Route } from "next";
import Image from "next/image";
import { usePathname } from "next/navigation";
import { IntentLink as Link } from "@/components/intent-link";

import {
	getShownSponsors,
	type HeaderSponsor as HeaderSponsorBrand,
	sponsorHref,
	sponsorRel,
} from "@/config/sponsor";
import { cn } from "@/lib/utils";

export function HeaderSponsor() {
	const shown = getShownSponsors();

	return (
		<div className="flex items-center gap-0.5">
			{shown.headerOpen ? <OpenSponsorSlot /> : null}
			{shown.header.map((sponsor) => (
				<SponsoredMark key={sponsor.href} sponsor={sponsor} />
			))}
		</div>
	);
}

function SponsoredMark({ sponsor }: { sponsor: HeaderSponsorBrand }) {
	return (
		<Tooltip>
			<TooltipTrigger
				render={
					<Button
						nativeButton={false}
						variant="ghost"
						size="icon-sm"
						className="p-1.5"
						render={
							<a
								href={sponsorHref(sponsor.href)}
								target="_blank"
								rel={sponsorRel(sponsor)}
								aria-label={sponsor.name}
							>
								<Image
									src={sponsor.logoSrc}
									alt=""
									width={24}
									height={24}
									unoptimized
									draggable={false}
									className={cn(
										"size-full object-contain",
										sponsor.logoDarkSrc && "dark:hidden",
									)}
								/>
								{sponsor.logoDarkSrc ? (
									<Image
										src={sponsor.logoDarkSrc}
										alt=""
										width={24}
										height={24}
										unoptimized
										draggable={false}
										className="hidden size-full object-contain dark:block"
									/>
								) : null}
							</a>
						}
					/>
				}
			/>
			<TooltipContent>{sponsor.name}</TooltipContent>
		</Tooltip>
	);
}

function OpenSponsorSlot() {
	const pathname = usePathname();
	const current = pathname === "/sponsor";

	return (
		<Tooltip>
			<TooltipTrigger
				render={
					<Button
						nativeButton={false}
						variant="ghost"
						size="icon-sm"
						className={cn(
							"text-muted-foreground",
							current && "bg-muted text-foreground",
						)}
						render={
							<Link
								href={"/sponsor" as Route}
								aria-label="Sponsor TentUI"
								aria-current={current ? "page" : undefined}
							>
								<ImageIcon className="size-[18px]" />
							</Link>
						}
					/>
				}
			/>
			<TooltipContent>Sponsor TentUI</TooltipContent>
		</Tooltip>
	);
}
