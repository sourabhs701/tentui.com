"use client";

import {
	ArrowUpRightIcon,
	GitCommitHorizontalIcon,
	LayersIcon,
} from "lucide-react";

import {
	HoverPeekCard,
	HoverPeekCardContent,
	HoverPeekCardDescription,
	HoverPeekCardFooter,
	HoverPeekCardGroup,
	HoverPeekCardHeader,
	HoverPeekCardMedia,
	HoverPeekCardTitle,
	HoverPeekCardTrigger,
} from "@/registry/components/hover-peek-card/hover-peek-card";

const TRIGGER_CLASS =
	"inline-flex items-center gap-1.5 rounded-[7px] bg-foreground/[0.045] px-2 py-[2.5px] font-medium text-[13px] leading-[18px] text-foreground no-underline ring-1 ring-inset ring-foreground/[0.08] transition-[background-color,box-shadow,color,scale,transform] duration-150 data-[state=open]:bg-foreground/[0.09] data-[state=open]:ring-foreground/[0.18] [@media(hover:hover)_and_(pointer:fine)]:hover:bg-foreground/[0.08] [@media(hover:hover)_and_(pointer:fine)]:hover:ring-foreground/[0.14]";

export function CacheGraphArtwork() {
	return (
		<svg
			viewBox="0 0 280 132"
			fill="none"
			aria-hidden="true"
			className="size-full bg-muted/40 dark:bg-white/[0.02]"
		>
			<defs>
				<linearGradient
					id="edge-cache-area"
					x1="0"
					y1="20"
					x2="0"
					y2="132"
					gradientUnits="userSpaceOnUse"
				>
					<stop offset="0%" stopColor="currentColor" stopOpacity="0.11" />
					<stop offset="100%" stopColor="currentColor" stopOpacity="0" />
				</linearGradient>
			</defs>

			{/* Subtle architectural gridlines */}
			<g stroke="currentColor" strokeOpacity="0.06" strokeWidth="1">
				<line x1="0" y1="36" x2="280" y2="36" />
				<line x1="0" y1="72" x2="280" y2="72" />
				<line x1="0" y1="108" x2="280" y2="108" />
				<line x1="70" y1="0" x2="70" y2="132" />
				<line x1="140" y1="0" x2="140" y2="132" />
				<line x1="210" y1="0" x2="210" y2="132" />
			</g>

			{/* Quiet typographic annotation */}
			<text
				x="14"
				y="23"
				fill="currentColor"
				fillOpacity="0.52"
				fontSize="9.5"
				fontWeight="500"
				letterSpacing="0.01em"
				fontFamily="ui-monospace, SFMono-Regular, Menlo, monospace"
			>
				99.4% HIT RATE
			</text>

			{/* Area + curve */}
			<path
				d="M0 102 C38 98, 62 84, 96 76 C132 68, 152 44, 192 38 C222 33, 250 28, 280 24 L280 132 L0 132 Z"
				fill="url(#edge-cache-area)"
			/>
			<path
				d="M0 102 C38 98, 62 84, 96 76 C132 68, 152 44, 192 38 C222 33, 250 28, 280 24"
				stroke="currentColor"
				strokeOpacity="0.72"
				strokeWidth="1.5"
				strokeLinecap="round"
			/>

			{/* Active datum with vertical guide */}
			<line
				x1="192"
				y1="38"
				x2="192"
				y2="132"
				stroke="currentColor"
				strokeOpacity="0.14"
				strokeDasharray="2 3"
			/>
			<circle cx="192" cy="38" r="8" fill="currentColor" fillOpacity="0.08" />
			<circle
				cx="192"
				cy="38"
				r="3.25"
				fill="var(--popover)"
				stroke="currentColor"
				strokeWidth="1.5"
			/>
		</svg>
	);
}

export function TokenRampArtwork() {
	const steps = [
		{ x: 18, label: "01", fillOpacity: 0.92, textOpacity: 0.95, invert: true },
		{ x: 69, label: "02", fillOpacity: 0.56, textOpacity: 0.9, invert: true },
		{
			x: 120,
			label: "03",
			fillOpacity: 0.24,
			textOpacity: 0.72,
			invert: false,
		},
		{ x: 171, label: "04", fillOpacity: 0.1, textOpacity: 0.62, invert: false },
		{
			x: 222,
			label: "05",
			fillOpacity: 0.04,
			textOpacity: 0.52,
			invert: false,
		},
	];

	return (
		<svg
			viewBox="0 0 280 132"
			fill="none"
			aria-hidden="true"
			className="size-full bg-muted/40 dark:bg-white/[0.02]"
		>
			<text
				x="18"
				y="23"
				fill="currentColor"
				fillOpacity="0.5"
				fontSize="9.5"
				fontWeight="500"
				letterSpacing="0.01em"
				fontFamily="ui-monospace, SFMono-Regular, Menlo, monospace"
			>
				SURFACE RAMP
			</text>
			<text
				x="262"
				y="23"
				textAnchor="end"
				fill="currentColor"
				fillOpacity="0.4"
				fontSize="9.5"
				fontFamily="ui-monospace, SFMono-Regular, Menlo, monospace"
			>
				OKLCH
			</text>

			{steps.map((step) => (
				<g key={step.label}>
					<rect
						x={step.x}
						y="36"
						width="40"
						height="78"
						rx="8"
						fill="currentColor"
						fillOpacity={step.fillOpacity}
						stroke="currentColor"
						strokeOpacity="0.12"
					/>
					<text
						x={step.x + 20}
						y="102"
						textAnchor="middle"
						fill={step.invert ? "var(--background)" : "currentColor"}
						fillOpacity={step.textOpacity}
						fontSize="9.5"
						fontWeight="500"
						fontFamily="ui-monospace, SFMono-Regular, Menlo, monospace"
					>
						{step.label}
					</text>
				</g>
			))}
		</svg>
	);
}

export default function HoverPeekCardPreview({
	initialOpenFirst = false,
}: {
	initialOpenFirst?: boolean;
}) {
	return (
		<HoverPeekCardGroup openDelay={200} closeDelay={150} side="top">
			<div className="flex w-full max-w-md flex-col items-center gap-2 px-3 py-1">
				<p className="text-center text-muted-foreground text-sm leading-8">
					Shipped{" "}
					<HoverPeekCard defaultOpen={initialOpenFirst}>
						<HoverPeekCardTrigger
							data-peek-trigger="edge-cache"
							className={TRIGGER_CLASS}
						>
							<GitCommitHorizontalIcon
								aria-hidden="true"
								className="size-3.5 text-muted-foreground"
							/>
							Edge Cache v3
						</HoverPeekCardTrigger>
						<HoverPeekCardContent className="w-[272px]">
							<HoverPeekCardMedia aspect="2/1">
								<CacheGraphArtwork />
							</HoverPeekCardMedia>
							<HoverPeekCardHeader>
								<div className="flex items-center justify-between gap-2">
									<HoverPeekCardTitle>Edge Cache v3</HoverPeekCardTitle>
									<span className="shrink-0 font-mono text-[11px] text-muted-foreground tabular-nums">
										11.4 ms
									</span>
								</div>
								<HoverPeekCardDescription>
									Stale-while-revalidate across 34 regions with instant
									invalidation.
								</HoverPeekCardDescription>
							</HoverPeekCardHeader>
							<HoverPeekCardFooter>
								<span className="font-mono text-[11px]">release/v3.4</span>
								<span className="inline-flex items-center gap-0.5 font-medium text-foreground">
									Inspect
									<ArrowUpRightIcon aria-hidden="true" className="size-3" />
								</span>
							</HoverPeekCardFooter>
						</HoverPeekCardContent>
					</HoverPeekCard>{" "}
					and{" "}
					<HoverPeekCard>
						<HoverPeekCardTrigger
							data-peek-trigger="surface-tokens"
							className={TRIGGER_CLASS}
						>
							<LayersIcon
								aria-hidden="true"
								className="size-3.5 text-muted-foreground"
							/>
							Surface Tokens
						</HoverPeekCardTrigger>
						<HoverPeekCardContent className="w-[272px]">
							<HoverPeekCardMedia aspect="2/1">
								<TokenRampArtwork />
							</HoverPeekCardMedia>
							<HoverPeekCardHeader>
								<div className="flex items-center justify-between gap-2">
									<HoverPeekCardTitle>Surface Tokens</HoverPeekCardTitle>
									<span className="shrink-0 font-mono text-[11px] text-muted-foreground tabular-nums">
										48 tokens
									</span>
								</div>
								<HoverPeekCardDescription>
									Optical contrast ramps and hairline elevation rings for light
									and dark.
								</HoverPeekCardDescription>
							</HoverPeekCardHeader>
							<HoverPeekCardFooter>
								<span className="font-mono text-[11px]">design/surfaces</span>
								<span className="inline-flex items-center gap-0.5 font-medium text-foreground">
									Inspect
									<ArrowUpRightIcon aria-hidden="true" className="size-3" />
								</span>
							</HoverPeekCardFooter>
						</HoverPeekCardContent>
					</HoverPeekCard>
					.
				</p>
				<p className="text-[11.5px] text-muted-foreground/75 [@media(hover:hover)]:hidden">
					Tap a reference to preview
				</p>
			</div>
		</HoverPeekCardGroup>
	);
}
