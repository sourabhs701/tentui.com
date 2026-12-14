"use client";

import { MotionConfig } from "motion/react";
import { useState } from "react";

import { cn } from "@/lib/utils";
import {
	ReactionBar,
	type ReactionCount,
} from "@/registry/components/reaction-bar/reaction-bar";

const MAX_VISIBLE_OPTIONS = [
	{ value: "1", label: "1" },
	{ value: "2", label: "2" },
	{ value: "3", label: "3" },
	{ value: "5", label: "5" },
];

const PICKER_OPTIONS = [
	{ value: "presets", label: "Presets" },
	{ value: "more", label: "Presets + more" },
];

const INCOMING: ReactionCount[] = [
	{ emoji: "😂", count: 3 },
	{ emoji: "❤️", count: 2 },
	{ emoji: "🎉", count: 1 },
	{ emoji: "👀", count: 1 },
];

const OUTGOING: ReactionCount[] = [{ emoji: "👍", count: 1 }];

function Segmented<T extends string>({
	label,
	value,
	options,
	onChange,
}: {
	label: string;
	value: T;
	options: { value: T; label: string }[];
	onChange: (value: T) => void;
}) {
	return (
		<div
			role="group"
			aria-label={label}
			className="inline-flex items-center rounded-full border border-border/80 bg-muted/40 p-0.5"
		>
			{options.map((option) => (
				<button
					key={option.value}
					type="button"
					aria-pressed={value === option.value}
					onClick={() => onChange(option.value)}
					className={cn(
						"cursor-pointer rounded-full px-2.5 py-1 font-medium text-[11.5px] outline-none transition-[background-color,color] duration-150 [-webkit-tap-highlight-color:transparent] focus-visible:ring-2 focus-visible:ring-ring/60",
						value === option.value
							? "bg-background text-foreground shadow-xs"
							: "text-muted-foreground [@media(hover:hover)_and_(pointer:fine)]:hover:text-foreground",
					)}
				>
					{option.label}
				</button>
			))}
		</div>
	);
}

function Toggle({
	pressed,
	onPressedChange,
	children,
}: {
	pressed: boolean;
	onPressedChange: (pressed: boolean) => void;
	children: string;
}) {
	return (
		<button
			type="button"
			aria-pressed={pressed}
			onClick={() => onPressedChange(!pressed)}
			className={cn(
				"cursor-pointer rounded-full border border-border/80 px-2.5 py-1 font-medium text-[11.5px] outline-none transition-[background-color,color] duration-150 [-webkit-tap-highlight-color:transparent] focus-visible:ring-2 focus-visible:ring-ring/60",
				pressed
					? "bg-foreground text-background"
					: "bg-muted/40 text-muted-foreground [@media(hover:hover)_and_(pointer:fine)]:hover:text-foreground",
			)}
		>
			{children}
		</button>
	);
}

function ReactionBarDemo() {
	const [picker, setPicker] = useState<"presets" | "more">("more");
	const [maxVisible, setMaxVisible] = useState("3");
	const [disabled, setDisabled] = useState(false);
	const [haptics, setHaptics] = useState(true);
	const [sound, setSound] = useState(false);
	const [failSaves, setFailSaves] = useState(false);
	const [reduceMotion, setReduceMotion] = useState(false);
	const [incoming, setIncoming] = useState<string[]>(["😂"]);
	const [lastEvent, setLastEvent] = useState("");

	const shared = {
		moreOptions: picker === "presets" ? (false as const) : undefined,
		maxVisible: Number(maxVisible),
		disabled,
		haptics,
		sound,
		onReact: (emoji: string, reacted: boolean) => {
			setLastEvent(`onReact("${emoji}", ${reacted})`);
			if (!failSaves) return;
			// Simulates a save that fails, so the optimistic toggle reverts.
			return new Promise<void>((_, reject) => {
				window.setTimeout(() => {
					setLastEvent(`onReact("${emoji}", ${reacted}) rejected, reverted`);
					reject(new Error("Network error"));
				}, 700);
			});
		},
	};

	return (
		<MotionConfig reducedMotion={reduceMotion ? "always" : "user"}>
			<div className="flex w-full max-w-lg flex-col gap-4 px-2 py-2 sm:px-0">
				<section className="flex flex-col gap-5 rounded-2xl border border-border/80 bg-card/60 p-4 shadow-xs sm:p-5">
					<div className="flex flex-wrap items-center gap-2">
						<Segmented
							label="Picker"
							value={picker}
							options={
								PICKER_OPTIONS as { value: "presets" | "more"; label: string }[]
							}
							onChange={setPicker}
						/>
						<span className="flex items-center gap-1.5">
							<span className="text-[11.5px] text-muted-foreground">
								Max visible
							</span>
							<Segmented
								label="Max visible"
								value={maxVisible}
								options={MAX_VISIBLE_OPTIONS}
								onChange={setMaxVisible}
							/>
						</span>
					</div>
					<div className="flex flex-wrap items-center gap-2">
						<Toggle pressed={disabled} onPressedChange={setDisabled}>
							Disabled
						</Toggle>
						<Toggle pressed={haptics} onPressedChange={setHaptics}>
							Haptics
						</Toggle>
						<Toggle pressed={sound} onPressedChange={setSound}>
							Sound
						</Toggle>
						<Toggle pressed={failSaves} onPressedChange={setFailSaves}>
							Fail saves
						</Toggle>
						<Toggle pressed={reduceMotion} onPressedChange={setReduceMotion}>
							Reduced motion
						</Toggle>
					</div>

					<div className="flex flex-col gap-9 pt-16 pb-5">
						<div className="flex items-end gap-2.5 pr-8">
							<span
								aria-hidden
								className="flex size-8 shrink-0 select-none items-center justify-center rounded-full bg-violet-500/15 font-semibold text-[11px] text-violet-700 dark:bg-violet-400/20 dark:text-violet-200"
							>
								TL
							</span>
							<div className="flex min-w-0 flex-col">
								{/* Controlled: the value lives here and could sync to a server. */}
								<ReactionBar
									{...shared}
									align="start"
									label="Message from Theo Lindqvist"
									reactions={INCOMING}
									value={incoming}
									onChange={setIncoming}
								>
									<p className="rounded-2xl rounded-bl-md bg-muted px-3.5 py-2.5 text-[13.5px] text-foreground leading-snug">
										Release notes are up. Who wants to write the changelog
										tweet?
									</p>
								</ReactionBar>
							</div>
						</div>

						<div className="flex justify-end pl-12">
							{/* Uncontrolled: the bar keeps its own state. */}
							<ReactionBar
								{...shared}
								label="Your message"
								reactions={OUTGOING}
								defaultValue={[]}
							>
								<p className="rounded-2xl rounded-br-md bg-primary px-3.5 py-2.5 text-[13.5px] text-primary-foreground leading-snug">
									On it. Draft in ten minutes.
								</p>
							</ReactionBar>
						</div>
					</div>

					<p className="min-h-4 text-center font-mono text-[11px] text-muted-foreground">
						{lastEvent ||
							`value: [${incoming.map((emoji) => `"${emoji}"`).join(", ")}]`}
					</p>
				</section>
			</div>
		</MotionConfig>
	);
}

export default ReactionBarDemo;
