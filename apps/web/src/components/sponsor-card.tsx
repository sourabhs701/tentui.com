"use client";

import { ArrowUpRightIcon } from "lucide-react";
import { motion, useReducedMotion } from "motion/react";
import type { Route } from "next";
import Image from "next/image";
import Link from "next/link";
import { type PointerEvent, type ReactNode, useEffect, useState } from "react";

import { CARD_ENTER_CLASS_NAME } from "@/components/component-card";
import {
	type FeedSponsor,
	getShownSponsors,
	SPONSOR_PLACEMENTS,
	sponsorHref,
} from "@/config/sponsor";
import { cn } from "@/lib/utils";

const ease = [0.22, 1, 0.36, 1] as const;

const CARD_SHELL_CLASS_NAME = cn(
	"group relative flex flex-col overflow-hidden rounded-xl border border-border bg-muted shadow-card",
	"transition-[border-color,box-shadow,transform] duration-200 ease-out",
	"hover:border-foreground/20 dark:hover:border-white/20",
	"focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2 focus-visible:ring-offset-background",
	"motion-safe:active:scale-[0.99]",
);

const GLASS_CHIP_CLASS_NAME = cn(
	"inline-flex h-7 items-center rounded-lg bg-background/90 px-2.5 text-[11.5px] shadow-[0_1px_2px_rgba(0,0,0,0.12)] ring-1 ring-black/10 backdrop-blur-md",
	"dark:bg-zinc-900/88 dark:ring-white/15",
);

// ─── Sponsor Card ──────────────────────────────────────────────────────────
// Sits in the components grid with the same shell as a component card: the
// sponsor booked in feed slot `slot`, or an open slot that links to /sponsor.
export function SponsorCard({ slot, index }: { slot: number; index: number }) {
	const [isHovered, setIsHovered] = useState(false);
	const sponsor = getShownSponsors().feed[slot];

	const handlePointerEnter = (event: PointerEvent<HTMLAnchorElement>) => {
		if (event.pointerType !== "touch") setIsHovered(true);
	};

	const handlePointerLeave = (event: PointerEvent<HTMLAnchorElement>) => {
		if (event.pointerType !== "touch") setIsHovered(false);
	};

	const interactionProps = {
		onPointerEnter: handlePointerEnter,
		onPointerLeave: handlePointerLeave,
		onFocus: () => setIsHovered(true),
		onBlur: () => setIsHovered(false),
		className: CARD_SHELL_CLASS_NAME,
	};

	return (
		<div
			className={CARD_ENTER_CLASS_NAME}
			style={{ animationDelay: `${0.02 * index}s` }}
		>
			{sponsor ? (
				<a
					href={sponsorHref(sponsor.href)}
					target="_blank"
					rel="sponsored noopener noreferrer"
					aria-label={`Sponsored: ${sponsor.name} — ${sponsor.description}`}
					{...interactionProps}
				>
					<CardChrome
						isHovered={isHovered}
						title={sponsor.name}
						action="Visit site"
						icon={<ArrowUpRightIcon className="size-3" />}
					>
						<SponsorMedia sponsor={sponsor} playing={isHovered} />
						<div
							aria-hidden
							className="pointer-events-none absolute inset-0 rounded-xl ring-1 ring-black/6 ring-inset dark:ring-white/10"
						/>
						<div
							aria-hidden
							className="pointer-events-none absolute inset-x-0 bottom-0 h-16 bg-gradient-to-t from-black/30 via-black/10 to-transparent opacity-80 transition-opacity duration-300 ease-out group-hover:opacity-100"
						/>
						<div
							aria-hidden
							className="absolute inset-x-2.5 bottom-2.5 flex items-center justify-between gap-2"
						>
							<div className="flex min-w-0 flex-1 items-center gap-1.5">
								<SponsorLogo sponsor={sponsor} />
								<div className="relative h-7 min-w-0 flex-1">
									<span
										className={cn(
											GLASS_CHIP_CLASS_NAME,
											"absolute top-0 left-0 max-w-full font-medium text-foreground dark:text-zinc-100",
											"transition-[opacity,transform,filter] duration-250 ease-out motion-reduce:transform-none motion-reduce:blur-none",
											isHovered
												? "pointer-events-none -translate-x-1 opacity-0 blur-[2px]"
												: "translate-x-0 opacity-100 blur-0",
										)}
									>
										<span className="truncate">{sponsor.name}</span>
									</span>
									<span
										className={cn(
											GLASS_CHIP_CLASS_NAME,
											"absolute top-0 left-0 max-w-full font-medium text-foreground dark:text-zinc-100",
											"transition-[opacity,transform,filter] duration-250 ease-out motion-reduce:transform-none motion-reduce:blur-none",
											isHovered
												? "translate-x-0 opacity-100 blur-0"
												: "pointer-events-none translate-x-1.5 opacity-0 blur-[2px]",
										)}
									>
										<span className="truncate">{sponsor.description}</span>
									</span>
								</div>
							</div>
							<span
								className={cn(
									GLASS_CHIP_CLASS_NAME,
									"shrink-0 bg-background/85 font-medium text-[11px] text-foreground/75 tracking-[0.01em] dark:bg-zinc-900/82 dark:text-zinc-300",
								)}
							>
								Sponsored
							</span>
						</div>
					</CardChrome>
				</a>
			) : (
				<Link
					href={"/sponsor" as Route}
					aria-label={`Open sponsor slot — Sponsor TentUI ($${SPONSOR_PLACEMENTS.feed.price}/month)`}
					{...interactionProps}
				>
					<CardChrome
						isHovered={isHovered}
						title="Open sponsor slot"
						action={`$${SPONSOR_PLACEMENTS.feed.price}/mo`}
						actionClassName="tabular-nums"
						icon={<ArrowUpRightIcon className="size-3" />}
					>
						<OpenSlot />
					</CardChrome>
				</Link>
			)}
		</div>
	);
}

function CardChrome({
	isHovered,
	title,
	action,
	actionClassName,
	icon,
	children,
}: {
	isHovered: boolean;
	title: string;
	action: string;
	actionClassName?: string;
	icon: ReactNode;
	children: ReactNode;
}) {
	return (
		<>
			<motion.div
				aria-hidden
				initial={false}
				animate={{ height: isHovered ? 32 : 0, opacity: isHovered ? 1 : 0 }}
				transition={{ duration: 0.4, ease }}
				className="overflow-hidden"
			>
				<div className="flex items-center justify-between gap-3 px-4 pt-3 pb-1">
					<span className="truncate text-muted-foreground text-xs">
						{title}
					</span>
					<span
						className={cn(
							"flex shrink-0 items-center gap-1 font-medium text-foreground/80 text-xs dark:text-zinc-300",
							actionClassName,
						)}
					>
						{action}
						<span className="transition-transform duration-200 ease-out group-hover:translate-x-0.5 group-hover:-translate-y-0.5 motion-reduce:transform-none">
							{icon}
						</span>
					</span>
				</div>
			</motion.div>
			<motion.div
				initial={false}
				animate={{ height: isHovered ? 228 : 260 }}
				transition={{ duration: 0.4, ease }}
				className="relative w-full overflow-hidden rounded-xl bg-background shadow-surface-inset"
			>
				{children}
			</motion.div>
		</>
	);
}

function SponsorLogo({ sponsor }: { sponsor: FeedSponsor }) {
	return (
		<span className="flex size-7 shrink-0 items-center justify-center rounded-lg bg-background/95 p-1.5 shadow-[0_1px_2px_rgba(0,0,0,0.12)] ring-1 ring-black/10 backdrop-blur-md dark:bg-zinc-900/95 dark:ring-white/15">
			<Image
				src={sponsor.logoSrc}
				alt=""
				width={16}
				height={16}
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
					width={16}
					height={16}
					unoptimized
					draggable={false}
					className="hidden size-full object-contain dark:block"
				/>
			) : null}
		</span>
	);
}

function SponsorMedia({
	sponsor,
	playing,
}: {
	sponsor: FeedSponsor;
	playing: boolean;
}) {
	const reduceMotion = useReducedMotion();
	const [video, setVideo] = useState<HTMLVideoElement | null>(null);
	// Attach the video on the first hover, so idle cards download nothing.
	const [activated, setActivated] = useState(false);
	const [videoReady, setVideoReady] = useState(false);

	const shouldPlay = playing && reduceMotion !== true;

	useEffect(() => {
		if (shouldPlay) setActivated(true);
	}, [shouldPlay]);

	useEffect(() => {
		if (!video) return;
		if (shouldPlay) {
			void video.play().catch(() => {});
		} else {
			video.pause();
			video.currentTime = 0;
			setVideoReady(false);
		}
	}, [video, shouldPlay]);

	return (
		<div className="pointer-events-none absolute inset-0 transition-transform duration-500 ease-[cubic-bezier(0.22,1,0.36,1)] motion-safe:group-hover:scale-[1.02]">
			<Image
				src={sponsor.imageSrc}
				alt=""
				fill
				sizes="(min-width: 1024px) 33vw, (min-width: 640px) 50vw, 100vw"
				unoptimized
				className={cn("object-cover", sponsor.imageDarkSrc && "dark:hidden")}
			/>
			{sponsor.imageDarkSrc ? (
				<Image
					src={sponsor.imageDarkSrc}
					alt=""
					fill
					sizes="(min-width: 1024px) 33vw, (min-width: 640px) 50vw, 100vw"
					unoptimized
					className="hidden object-cover dark:block"
				/>
			) : null}
			{sponsor.videoSrc && activated && reduceMotion !== true ? (
				<video
					ref={setVideo}
					src={sponsor.videoSrc}
					aria-hidden
					tabIndex={-1}
					muted
					loop
					playsInline
					disablePictureInPicture
					preload="none"
					onPlaying={() => setVideoReady(true)}
					className={cn(
						"absolute inset-0 size-full object-cover transition-opacity duration-300 ease-out motion-reduce:hidden",
						shouldPlay && videoReady ? "opacity-100" : "opacity-0",
					)}
				/>
			) : null}
		</div>
	);
}

function OpenSlot() {
	return (
		<div className="relative flex size-full flex-col items-center justify-center bg-surface/55 px-6 text-center dark:bg-card/35">
			<div
				aria-hidden
				className="pointer-events-none absolute inset-0 text-foreground/[0.12] opacity-70 transition-opacity duration-300 ease-out group-hover:opacity-100 dark:text-foreground/[0.16]"
				style={{
					backgroundImage:
						"radial-gradient(circle, currentColor 1px, transparent 1px)",
					backgroundSize: "16px 16px",
					maskImage:
						"radial-gradient(ellipse 78% 72% at 50% 50%, black 25%, transparent 100%)",
					WebkitMaskImage:
						"radial-gradient(ellipse 78% 72% at 50% 50%, black 25%, transparent 100%)",
				}}
			/>
			<div
				aria-hidden
				className="film-grain pointer-events-none absolute inset-0 opacity-[0.07] dark:opacity-[0.04]"
			/>
			<div
				aria-hidden
				className="pointer-events-none absolute inset-0 bg-[radial-gradient(ellipse_80%_55%_at_50%_0%,var(--accent),transparent_70%)] opacity-0 transition-opacity duration-300 ease-out group-hover:opacity-100"
			/>
			<CornerTicks />

			<div className="relative flex flex-col items-center">
				<span className="inline-flex items-center gap-1.5 rounded-full border border-border/80 bg-background/90 px-2.5 py-0.5 font-medium text-[11px] text-muted-foreground shadow-2xs backdrop-blur-xs transition-colors duration-200 group-hover:border-foreground/15 group-hover:text-foreground/80">
					<span className="size-1.5 rounded-full bg-emerald-500" />
					Available slot
				</span>

				<div className="mt-3 max-w-[240px] space-y-1">
					<p className="font-medium text-[15px] text-foreground tracking-[-0.015em]">
						Your product here
					</p>
					<p className="text-balance text-muted-foreground text-xs leading-relaxed">
						Reach developers and designers browsing TentUI components.
					</p>
				</div>

				<span className="mt-4 inline-flex items-center gap-1 rounded-full border border-border bg-background px-3 py-1 font-medium text-foreground text-xs shadow-[0_1px_2px_rgba(0,0,0,0.04)] transition-[border-color,background-color,box-shadow] duration-200 ease-out group-hover:border-foreground/25 group-hover:bg-accent/60 group-hover:shadow-[0_2px_6px_rgba(0,0,0,0.06)] dark:shadow-none dark:group-hover:bg-accent">
					Sponsor TentUI
					<ArrowUpRightIcon className="size-3 text-muted-foreground transition-transform duration-200 ease-out group-hover:translate-x-0.5 group-hover:-translate-y-0.5 group-hover:text-foreground motion-reduce:transform-none" />
				</span>
			</div>
		</div>
	);
}

function CornerTicks() {
	const tick =
		"pointer-events-none absolute size-2.5 border-foreground/15 transition-colors duration-200 ease-out group-hover:border-foreground/35";
	return (
		<div aria-hidden>
			<span
				className={cn(tick, "top-3 left-3 rounded-tl-[2px] border-t border-l")}
			/>
			<span
				className={cn(tick, "top-3 right-3 rounded-tr-[2px] border-t border-r")}
			/>
			<span
				className={cn(
					tick,
					"bottom-3 left-3 rounded-bl-[2px] border-b border-l",
				)}
			/>
			<span
				className={cn(
					tick,
					"right-3 bottom-3 rounded-br-[2px] border-r border-b",
				)}
			/>
		</div>
	);
}
