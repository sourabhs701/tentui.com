"use client";

import {
	ArrowUpRightIcon,
	CheckIcon,
	CopyIcon,
	FileTextIcon,
	GitPullRequestIcon,
} from "lucide-react";
import { useState } from "react";

import {
	HoverPeekCard,
	HoverPeekCardContent,
	HoverPeekCardDescription,
	HoverPeekCardFooter,
	HoverPeekCardGroup,
	HoverPeekCardHeader,
	HoverPeekCardMedia,
	HoverPeekCardMeta,
	HoverPeekCardTitle,
	HoverPeekCardTrigger,
	type HoverPeekCardVariant,
} from "@/registry/components/hover-peek-card/hover-peek-card";

const VARIANTS: Array<{ id: HoverPeekCardVariant; label: string }> = [
	{ id: "elevated", label: "Elevated" },
	{ id: "glass", label: "Glass" },
	{ id: "minimal", label: "Minimal" },
];

const INLINE_CHIP_CLASS =
	"inline-flex items-center gap-1.5 rounded-[7px] bg-foreground/[0.045] px-2 py-[2.5px] font-medium text-[13px] leading-[18px] text-foreground no-underline ring-1 ring-inset ring-foreground/[0.08] transition-[background-color,box-shadow,color,scale,transform] duration-150 data-[state=open]:bg-foreground/[0.09] data-[state=open]:ring-foreground/[0.18] [@media(hover:hover)_and_(pointer:fine)]:hover:bg-foreground/[0.08] [@media(hover:hover)_and_(pointer:fine)]:hover:ring-foreground/[0.14]";

function SpringResponseArtwork() {
	return (
		<svg
			viewBox="0 0 300 132"
			fill="none"
			aria-hidden="true"
			className="size-full bg-muted/40 dark:bg-white/[0.02]"
		>
			<defs>
				<linearGradient
					id="spring-curve-fill"
					x1="0"
					y1="30"
					x2="0"
					y2="132"
					gradientUnits="userSpaceOnUse"
				>
					<stop offset="0%" stopColor="currentColor" stopOpacity="0.1" />
					<stop offset="100%" stopColor="currentColor" stopOpacity="0" />
				</linearGradient>
			</defs>

			{/* Subtle reference axes */}
			<g stroke="currentColor" strokeOpacity="0.06" strokeWidth="1">
				<line x1="0" y1="36" x2="300" y2="36" />
				<line x1="0" y1="72" x2="300" y2="72" />
				<line x1="0" y1="108" x2="300" y2="108" />
				<line x1="75" y1="0" x2="75" y2="132" />
				<line x1="150" y1="0" x2="150" y2="132" />
				<line x1="225" y1="0" x2="225" y2="132" />
			</g>

			{/* Target settle line */}
			<line
				x1="18"
				y1="36"
				x2="282"
				y2="36"
				stroke="currentColor"
				strokeOpacity="0.18"
				strokeDasharray="3 4"
			/>

			{/* Quiet labels */}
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
				CRITICALLY DAMPED · ζ 1.0
			</text>
			<text
				x="282"
				y="23"
				textAnchor="end"
				fill="currentColor"
				fillOpacity="0.4"
				fontSize="9.5"
				fontFamily="ui-monospace, SFMono-Regular, Menlo, monospace"
			>
				220ms
			</text>

			{/* Linear baseline comparison */}
			<path
				d="M18 108 L206 36"
				stroke="currentColor"
				strokeOpacity="0.16"
				strokeWidth="1.25"
				strokeDasharray="2 3"
			/>

			{/* Critically damped spring response */}
			<path
				d="M18 108 C42 62, 68 42, 118 37.5 C164 36.2, 224 36, 282 36 L282 132 L18 132 Z"
				fill="url(#spring-curve-fill)"
			/>
			<path
				d="M18 108 C42 62, 68 42, 118 37.5 C164 36.2, 224 36, 282 36"
				stroke="currentColor"
				strokeOpacity="0.78"
				strokeWidth="1.6"
				strokeLinecap="round"
			/>

			{/* Anchor points */}
			<circle cx="18" cy="108" r="2.75" fill="currentColor" fillOpacity="0.5" />
			<circle cx="118" cy="37.5" r="7" fill="currentColor" fillOpacity="0.08" />
			<circle
				cx="118"
				cy="37.5"
				r="3"
				fill="var(--popover)"
				stroke="currentColor"
				strokeWidth="1.5"
			/>
		</svg>
	);
}

function CopyRefButton({ value }: { value: string }) {
	const [copied, setCopied] = useState(false);

	const handleCopy = () => {
		if (typeof navigator !== "undefined" && navigator.clipboard) {
			void navigator.clipboard.writeText(value).catch(() => undefined);
		}
		setCopied(true);
		window.setTimeout(() => setCopied(false), 1400);
	};

	return (
		<button
			type="button"
			onClick={handleCopy}
			className="inline-flex min-h-7 cursor-pointer items-center gap-1 rounded-md px-2 py-0.5 font-medium text-[11px] text-foreground transition-[background-color,scale,transform] duration-150 focus-visible:outline-2 focus-visible:outline-foreground/80 focus-visible:outline-solid active:scale-[0.97] motion-reduce:transition-none motion-reduce:active:scale-100 sm:min-h-6 sm:px-1.5 [@media(hover:hover)_and_(pointer:fine)]:hover:bg-foreground/[0.06]"
		>
			{copied ? (
				<>
					<CheckIcon aria-hidden="true" className="size-3 text-emerald-500" />
					Copied
				</>
			) : (
				<>
					<CopyIcon
						aria-hidden="true"
						className="size-3 text-muted-foreground"
					/>
					Copy
				</>
			)}
		</button>
	);
}

export default function HoverPeekCardDemo() {
	const [variant, setVariant] = useState<HoverPeekCardVariant>("elevated");

	return (
		<div className="flex w-full max-w-[520px] flex-col items-center gap-6 px-2 py-3 sm:px-0">
			{/* Single restrained surface variant switcher */}
			<div
				role="radiogroup"
				aria-label="Card surface variant"
				className="inline-flex items-center rounded-full bg-muted/65 p-0.5 ring-1 ring-foreground/[0.06] ring-inset"
			>
				{VARIANTS.map((item) => {
					const active = variant === item.id;
					return (
						<button
							key={item.id}
							type="button"
							role="radio"
							aria-checked={active}
							onClick={() => setVariant(item.id)}
							className={`min-h-8 cursor-pointer rounded-full px-3.5 py-1 font-medium text-xs outline-none transition-[background-color,color,box-shadow,scale,transform] duration-150 focus-visible:ring-2 focus-visible:ring-ring/50 active:scale-[0.98] motion-reduce:transition-none motion-reduce:active:scale-100 sm:min-h-7 sm:px-3 ${
								active
									? "bg-background text-foreground shadow-[0_1px_2px_rgb(0_0_0/0.08)] ring-1 ring-foreground/[0.06] dark:bg-foreground/[0.12] dark:shadow-none dark:ring-foreground/[0.1]"
									: "text-muted-foreground [@media(hover:hover)_and_(pointer:fine)]:hover:text-foreground"
							}`}
						>
							{item.label}
						</button>
					);
				})}
			</div>

			{/* Editorial changelog surface with coordinated HoverPeekCardGroup */}
			<HoverPeekCardGroup
				variant={variant}
				side="top"
				openDelay={220}
				closeDelay={165}
				skipDelayDuration={380}
			>
				<div className="w-full rounded-2xl border border-border/70 bg-card/55 px-5 py-5 shadow-[0_1px_2px_rgb(0_0_0/0.025)] sm:px-6 sm:py-5 dark:bg-card/45">
					<div className="flex items-center justify-between gap-2 pb-3.5 text-muted-foreground text-xs">
						<span className="font-medium text-foreground">Changelog</span>
						<span className="font-mono text-[11px] tabular-nums">v2.14.0</span>
					</div>

					<p className="text-[14.5px] text-muted-foreground leading-[1.95]">
						In this cycle{" "}
						<HoverPeekCard>
							<HoverPeekCardTrigger asChild className={INLINE_CHIP_CLASS}>
								<button type="button">
									<span
										aria-hidden="true"
										className="grid size-4 shrink-0 place-items-center rounded-full bg-foreground font-semibold text-[8.5px] text-background tracking-tight"
									>
										MC
									</span>
									@maya
								</button>
							</HoverPeekCardTrigger>
							<HoverPeekCardContent className="w-[280px]">
								<HoverPeekCardHeader>
									<div className="flex items-center gap-2.5">
										<div className="grid size-8 shrink-0 place-items-center rounded-full bg-foreground font-semibold text-[11px] text-background">
											MC
										</div>
										<div className="min-w-0">
											<HoverPeekCardTitle>Maya Chen</HoverPeekCardTitle>
											<p className="truncate text-[12px] text-muted-foreground">
												Staff Design Engineer
											</p>
										</div>
									</div>
									<HoverPeekCardDescription className="mt-2">
										Maintains motion primitives, floating surface positioning,
										and optical tokens across the web app.
									</HoverPeekCardDescription>
									<HoverPeekCardMeta>
										<span>San Francisco</span>
										<span>&middot;</span>
										<span>Design Systems</span>
									</HoverPeekCardMeta>
								</HoverPeekCardHeader>
								<HoverPeekCardFooter>
									<span className="font-mono text-[11px]">@maya</span>
									<CopyRefButton value="@maya" />
								</HoverPeekCardFooter>
							</HoverPeekCardContent>
						</HoverPeekCard>{" "}
						merged{" "}
						<HoverPeekCard>
							<HoverPeekCardTrigger
								className={`${INLINE_CHIP_CLASS} font-mono text-[12.5px]`}
							>
								<GitPullRequestIcon
									aria-hidden="true"
									className="size-3.5 text-emerald-600 dark:text-emerald-400"
								/>
								#418
							</HoverPeekCardTrigger>
							<HoverPeekCardContent className="w-[296px]">
								<HoverPeekCardMedia aspect="2/1">
									<SpringResponseArtwork />
								</HoverPeekCardMedia>
								<HoverPeekCardHeader>
									<div className="flex items-center justify-between gap-2">
										<HoverPeekCardTitle>
											Origin-aware spring overlays
										</HoverPeekCardTitle>
										<span className="shrink-0 font-medium text-[11px] text-emerald-600 dark:text-emerald-400">
											Merged
										</span>
									</div>
									<HoverPeekCardDescription>
										Replaces fixed fades with critically damped springs anchored
										to trigger edges and safe-corridor grace.
									</HoverPeekCardDescription>
								</HoverPeekCardHeader>
								<HoverPeekCardFooter>
									<span className="font-mono text-[11px] tabular-nums">
										+412 &minus;188
									</span>
									<CopyRefButton value="tentui#418" />
								</HoverPeekCardFooter>
							</HoverPeekCardContent>
						</HoverPeekCard>{" "}
						and updated{" "}
						<HoverPeekCard>
							<HoverPeekCardTrigger className={INLINE_CHIP_CLASS}>
								<FileTextIcon
									aria-hidden="true"
									className="size-3.5 text-muted-foreground"
								/>
								motion-spec.md
							</HoverPeekCardTrigger>
							<HoverPeekCardContent className="w-[280px]">
								<HoverPeekCardHeader>
									<div className="flex items-center justify-between gap-2">
										<HoverPeekCardTitle>motion-spec.md</HoverPeekCardTitle>
										<span className="shrink-0 font-mono text-[11px] text-muted-foreground">
											v4
										</span>
									</div>
									<HoverPeekCardDescription>
										Defines response budgets under 300ms, asymmetric exit
										curves, and touch long-press thresholds across surfaces.
									</HoverPeekCardDescription>
								</HoverPeekCardHeader>
								<HoverPeekCardFooter>
									<span className="font-mono text-[11px]">
										docs/motion-spec.md
									</span>
									<span className="inline-flex items-center gap-0.5 font-medium text-foreground">
										Open
										<ArrowUpRightIcon aria-hidden="true" className="size-3" />
									</span>
								</HoverPeekCardFooter>
							</HoverPeekCardContent>
						</HoverPeekCard>{" "}
						with zero layout shift across devices.
					</p>
				</div>
			</HoverPeekCardGroup>

			<p className="text-[11.5px] text-muted-foreground/75 [@media(hover:hover)]:hidden">
				Tap or press and hold any reference to preview
			</p>
		</div>
	);
}
