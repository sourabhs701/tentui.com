"use client";

import { GitCommitHorizontalIcon, LayersIcon } from "lucide-react";
import { useEffect, useRef, useState } from "react";

import {
	HoverPeekCard,
	HoverPeekCardContent,
	HoverPeekCardDescription,
	HoverPeekCardGroup,
	HoverPeekCardHeader,
	HoverPeekCardMedia,
	HoverPeekCardTitle,
	HoverPeekCardTrigger,
} from "@/registry/components/hover-peek-card/hover-peek-card";
import {
	CacheGraphArtwork,
	TokenRampArtwork,
} from "@/registry/examples/hover-peek-card-preview";

/** Time in ms to let the portaled spring settle before the static still is snapped. */
const SETTLE_MS = 450;

const TRIGGER_CLASS =
	"inline-flex items-center gap-1.5 rounded-[7px] bg-foreground/[0.045] px-2 py-[2.5px] font-medium text-[13px] leading-[18px] text-foreground no-underline ring-1 ring-inset ring-foreground/[0.08] transition-[background-color,box-shadow,color,transform] duration-150 hover:bg-foreground/[0.08] hover:ring-foreground/[0.14] data-[state=open]:bg-foreground/[0.09] data-[state=open]:ring-foreground/[0.18]";

const PEEKS = [
	{
		id: "edge-cache",
		label: "Edge Cache v3",
		icon: GitCommitHorizontalIcon,
		artwork: CacheGraphArtwork,
		meta: "11.4 ms",
		description: "Stale-while-revalidate across 34 regions.",
	},
	{
		id: "surface-tokens",
		label: "Surface Tokens",
		icon: LayersIcon,
		artwork: TokenRampArtwork,
		meta: "48 tokens",
		description: "Contrast ramps for light and dark.",
	},
] as const;

/**
 * Framed for the 480x360 component card capture: one sentence with two
 * inline references and a compact card lifted out of the first, so it reads
 * as "hover a link, get a preview". Motion captures (`?motion`) start closed
 * so the scripted cursor hovers in, glides across triggers, and settles back.
 */
export function HoverPeekCardCapture() {
	const rootRef = useRef<HTMLDivElement>(null);
	const [initialOpen, setInitialOpen] = useState<boolean | null>(null);

	useEffect(() => {
		const isMotion = new URLSearchParams(window.location.search).has("motion");
		setInitialOpen(!isMotion);
		if (!isMotion) {
			rootRef.current?.animate([{ opacity: 1 }, { opacity: 1 }], {
				duration: SETTLE_MS,
			});
		}
	}, []);

	return (
		<div
			ref={rootRef}
			className="flex size-full flex-col items-center justify-end px-6 pb-[66px]"
		>
			{initialOpen !== null ? (
				<HoverPeekCardGroup openDelay={200} closeDelay={150} side="top">
					<p className="text-center text-muted-foreground text-sm leading-8">
						Shipped{" "}
						{PEEKS.map(
							(
								{ id, label, icon: Icon, artwork: Artwork, meta, description },
								index,
							) => (
								<span key={id}>
									{index > 0 ? " and " : null}
									<HoverPeekCard defaultOpen={index === 0 && initialOpen}>
										<HoverPeekCardTrigger
											data-peek-trigger={id}
											className={TRIGGER_CLASS}
										>
											<Icon
												aria-hidden="true"
												className="size-3.5 text-muted-foreground"
											/>
											{label}
										</HoverPeekCardTrigger>
										<HoverPeekCardContent className="w-[232px]">
											<HoverPeekCardMedia aspect="2/1">
												<Artwork />
											</HoverPeekCardMedia>
											<HoverPeekCardHeader>
												<div className="flex items-center justify-between gap-2">
													<HoverPeekCardTitle>{label}</HoverPeekCardTitle>
													<span className="shrink-0 font-mono text-[11px] text-muted-foreground tabular-nums">
														{meta}
													</span>
												</div>
												<HoverPeekCardDescription>
													{description}
												</HoverPeekCardDescription>
											</HoverPeekCardHeader>
										</HoverPeekCardContent>
									</HoverPeekCard>
								</span>
							),
						)}
						.
					</p>
				</HoverPeekCardGroup>
			) : null}
		</div>
	);
}
