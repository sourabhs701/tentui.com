"use client";

import { ArrowUpRightIcon, RotateCwIcon } from "lucide-react";
import { useRef, useState } from "react";

import { cn } from "@/lib/utils";
import {
	TextScramble,
	type TextScrambleDirection,
	type TextScrambleHandle,
	type TextScramblePreset,
} from "@/registry/components/text-scramble/text-scramble";

const STATUS_OPTIONS = [
	{ value: "Drafting", dotClassName: "bg-muted-foreground/50" },
	{ value: "Reviewing", dotClassName: "bg-amber-500" },
	{ value: "Deploying", dotClassName: "bg-sky-500" },
	{ value: "Published", dotClassName: "bg-emerald-500" },
] as const;

const DIRECTION_OPTIONS: { value: TextScrambleDirection; label: string }[] = [
	{ value: "ltr", label: "Start" },
	{ value: "rtl", label: "End" },
	{ value: "center", label: "Center" },
	{ value: "random", label: "Random" },
];

const CHARSET_OPTIONS: {
	value: TextScramblePreset;
	label: string;
	sample: string;
}[] = [
	{
		value: "alphanumeric",
		label: "Alphanumeric",
		sample: "Release v2.4 · Ready",
	},
	{ value: "uppercase", label: "Uppercase", sample: "DEPLOYED TO EDGE" },
	{ value: "numeric", label: "Numeric", sample: "0.014 s · 99.98%" },
	{ value: "binary", label: "Binary", sample: "01001010 01101111" },
	{ value: "symbols", label: "Symbols", sample: "v2.4 · 14ms · OK" },
];

const NAV_ITEMS = [
	{ index: "01", title: "Typography", meta: "Optical kerning" },
	{ index: "02", title: "Interaction", meta: "Interruptible motion" },
	{ index: "03", title: "Engineering", meta: "Zero layout shift" },
] as const;

function ReplayButton({
	onClick,
	label = "Replay",
}: {
	onClick: () => void;
	label?: string;
}) {
	return (
		<button
			type="button"
			onClick={onClick}
			aria-label={label}
			className="inline-flex h-7 shrink-0 cursor-pointer items-center gap-1.5 rounded-lg border border-border/80 bg-background px-2.5 font-medium text-muted-foreground text-xs outline-none transition-[background-color,color,scale] duration-150 ease-out [-webkit-tap-highlight-color:transparent] hover:bg-muted/70 hover:text-foreground focus-visible:ring-3 focus-visible:ring-ring/50 active:scale-[0.97] motion-reduce:transition-none motion-reduce:active:scale-100"
		>
			<RotateCwIcon aria-hidden="true" className="size-3" />
			<span>Replay</span>
		</button>
	);
}

function NavigationRow({
	index,
	title,
	meta,
}: {
	index: string;
	title: string;
	meta: string;
}) {
	const scrambleRef = useRef<TextScrambleHandle>(null);

	return (
		<button
			type="button"
			onClick={() => scrambleRef.current?.replay()}
			onPointerEnter={(event) => {
				if (event.pointerType !== "touch") {
					scrambleRef.current?.replay();
				}
			}}
			onFocus={(event) => {
				if (event.currentTarget.matches(":focus-visible")) {
					scrambleRef.current?.replay();
				}
			}}
			className="group flex w-full cursor-pointer items-center justify-between gap-3 px-4 py-3.5 text-left outline-none transition-colors duration-150 [-webkit-tap-highlight-color:transparent] hover:bg-muted/45 focus-visible:bg-muted/45 focus-visible:ring-2 focus-visible:ring-ring/50 focus-visible:ring-inset sm:px-5"
		>
			<div className="flex min-w-0 items-center gap-3">
				<span className="font-mono text-[11px] text-muted-foreground/60 tabular-nums">
					{index}
				</span>
				<TextScramble
					ref={scrambleRef}
					as="span"
					trigger="manual"
					duration={420}
					speed={28}
					className="font-medium text-foreground text-sm tracking-[-0.01em]"
				>
					{title}
				</TextScramble>
			</div>
			<div className="flex shrink-0 items-center gap-2">
				<span className="text-muted-foreground text-xs">{meta}</span>
				<ArrowUpRightIcon
					aria-hidden="true"
					className="size-3.5 text-muted-foreground/55 transition-[color,translate] duration-150 ease-out group-hover:text-foreground motion-reduce:transition-none [@media(hover:hover)]:group-hover:translate-x-0.5 [@media(hover:hover)]:group-hover:-translate-y-0.5"
				/>
			</div>
		</button>
	);
}

function TextScrambleDemo() {
	const [status, setStatus] =
		useState<(typeof STATUS_OPTIONS)[number]["value"]>("Deploying");
	const [direction, setDirection] = useState<TextScrambleDirection>("ltr");
	const [charset, setCharset] = useState<TextScramblePreset>("alphanumeric");

	const statusRef = useRef<TextScrambleHandle>(null);
	const charsetRef = useRef<TextScrambleHandle>(null);

	const activeStatus =
		STATUS_OPTIONS.find((item) => item.value === status) ?? STATUS_OPTIONS[2]!;
	const activeCharset =
		CHARSET_OPTIONS.find((item) => item.value === charset) ??
		CHARSET_OPTIONS[0]!;

	return (
		<div className="flex w-full max-w-lg flex-col gap-4 px-2 py-2 sm:gap-5 sm:px-0">
			{/* Dynamic text morphing & sweep direction */}
			<section className="rounded-2xl border border-border/80 bg-card/60 p-4 shadow-xs sm:p-5">
				<div className="flex items-center justify-between gap-3">
					<p className="font-medium text-muted-foreground text-xs">
						Dynamic morphing
					</p>
					<ReplayButton
						label="Replay status scramble"
						onClick={() => statusRef.current?.replay()}
					/>
				</div>

				<div className="mt-4 flex min-h-11 items-center gap-2.5">
					<span
						aria-hidden="true"
						className={cn(
							"size-2 shrink-0 rounded-full transition-colors duration-200",
							activeStatus.dotClassName,
						)}
					/>
					<TextScramble
						ref={statusRef}
						as="h3"
						size="md"
						trigger="manual"
						direction={direction}
						duration={560}
						className="text-foreground"
					>
						{`Status: ${status}`}
					</TextScramble>
				</div>

				<div
					role="group"
					aria-label="Deployment status"
					className="mt-4 grid grid-cols-4 gap-1 rounded-xl bg-muted/70 p-1 ring-1 ring-foreground/[0.05]"
				>
					{STATUS_OPTIONS.map((option) => {
						const active = status === option.value;
						return (
							<button
								key={option.value}
								type="button"
								aria-pressed={active}
								onClick={() => setStatus(option.value)}
								className={cn(
									"min-h-8 cursor-pointer truncate rounded-lg px-1 font-medium text-[11px] outline-none transition-[background-color,color,scale] duration-150 ease-out [-webkit-tap-highlight-color:transparent] focus-visible:ring-3 focus-visible:ring-ring/50 active:scale-[0.98] motion-reduce:transition-none motion-reduce:active:scale-100 sm:min-h-7 sm:px-2 sm:text-xs",
									active
										? "bg-background text-foreground shadow-xs ring-1 ring-foreground/[0.06] dark:bg-foreground/[0.12] dark:shadow-none dark:ring-foreground/[0.1]"
										: "text-muted-foreground hover:text-foreground",
								)}
							>
								{option.value}
							</button>
						);
					})}
				</div>

				<div className="mt-4 flex flex-wrap items-center justify-between gap-2 border-border/60 border-t pt-3.5">
					<span className="text-muted-foreground text-xs">Sweep</span>
					<div
						role="group"
						aria-label="Sweep direction"
						className="flex items-center gap-1"
					>
						{DIRECTION_OPTIONS.map((option) => {
							const active = direction === option.value;
							return (
								<button
									key={option.value}
									type="button"
									aria-pressed={active}
									onClick={() => {
										setDirection(option.value);
										requestAnimationFrame(() => statusRef.current?.replay());
									}}
									className={cn(
										"h-7 cursor-pointer rounded-md px-2 font-medium text-xs outline-none transition-[background-color,color,scale] duration-150 ease-out [-webkit-tap-highlight-color:transparent] focus-visible:ring-3 focus-visible:ring-ring/50 active:scale-[0.97] motion-reduce:transition-none motion-reduce:active:scale-100",
										active
											? "bg-foreground/[0.08] text-foreground dark:bg-foreground/[0.14]"
											: "text-muted-foreground hover:bg-muted/60 hover:text-foreground",
									)}
								>
									{option.label}
								</button>
							);
						})}
					</div>
				</div>
			</section>

			{/* Character sets */}
			<section className="rounded-2xl border border-border/80 bg-card/60 p-4 shadow-xs sm:p-5">
				<div className="flex items-center justify-between gap-3">
					<p className="font-medium text-muted-foreground text-xs">
						Character sets
					</p>
					<ReplayButton
						label="Replay character set scramble"
						onClick={() => charsetRef.current?.replay()}
					/>
				</div>

				<div className="mt-3.5 flex items-center justify-between gap-3 rounded-xl border border-border/60 bg-muted/35 px-3.5 py-3 sm:px-4">
					<TextScramble
						ref={charsetRef}
						as="span"
						trigger="manual"
						characterSet={activeCharset.value}
						duration={620}
						className="font-medium font-mono text-foreground text-sm tabular-nums tracking-tight"
					>
						{activeCharset.sample}
					</TextScramble>
					<span className="hidden shrink-0 font-mono text-[11px] text-muted-foreground/70 sm:inline">
						{activeCharset.value}
					</span>
				</div>

				<div
					role="group"
					aria-label="Scramble character set"
					className="mt-3.5 flex flex-wrap gap-1.5"
				>
					{CHARSET_OPTIONS.map((option) => {
						const active = charset === option.value;
						return (
							<button
								key={option.value}
								type="button"
								aria-pressed={active}
								onClick={() => {
									if (option.value === charset) {
										charsetRef.current?.replay();
									} else {
										setCharset(option.value);
									}
								}}
								className={cn(
									"h-7 cursor-pointer rounded-lg px-2.5 font-medium text-xs outline-none transition-[background-color,color,scale] duration-150 ease-out [-webkit-tap-highlight-color:transparent] focus-visible:ring-3 focus-visible:ring-ring/50 active:scale-[0.97] motion-reduce:transition-none motion-reduce:active:scale-100",
									active
										? "bg-foreground text-background shadow-xs"
										: "bg-muted/65 text-muted-foreground hover:bg-muted hover:text-foreground",
								)}
							>
								{option.label}
							</button>
						);
					})}
				</div>
			</section>

			{/* Hover & keyboard focus navigation */}
			<section className="overflow-hidden rounded-2xl border border-border/80 bg-card/60 shadow-xs">
				<div className="flex items-center justify-between border-border/60 border-b px-4 py-3 sm:px-5">
					<p className="font-medium text-muted-foreground text-xs">
						Hover &amp; keyboard focus
					</p>
					<span className="text-[11px] text-muted-foreground/70">
						<span className="pointer-coarse:hidden">Hover or Tab</span>
						<span className="pointer-coarse:inline hidden">Tap row</span>
					</span>
				</div>
				<div className="divide-y divide-border/60">
					{NAV_ITEMS.map((item) => (
						<NavigationRow
							key={item.title}
							index={item.index}
							title={item.title}
							meta={item.meta}
						/>
					))}
				</div>
			</section>
		</div>
	);
}

export default TextScrambleDemo;
