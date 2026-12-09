"use client";

import {
	BellRingIcon,
	BoxIcon,
	GlobeIcon,
	KeyRoundIcon,
	RocketIcon,
	SparklesIcon,
	UsersIcon,
} from "lucide-react";
import { useState } from "react";

import { cn } from "@/lib/utils";
import { TimelineRail } from "@/registry/components/timeline-rail/timeline-rail";

const EVENTS = [
	{
		time: "Mar 2026",
		dateTime: "2026-03",
		title: "Shipped v1",
		icon: RocketIcon,
		body: "Initial release to early access, with projects, comments, and a first pass at search.",
	},
	{
		time: "Apr 2026",
		dateTime: "2026-04",
		title: "Single sign-on",
		icon: KeyRoundIcon,
		body: "SAML and Google Workspace sign-in for every paid plan.",
	},
	{
		time: "Jun 2026",
		dateTime: "2026-06",
		title: "Team plans",
		icon: UsersIcon,
		body: "Shared workspaces with owner, editor, and viewer roles, and seat-based billing.",
	},
	{
		time: "Aug 2026",
		dateTime: "2026-08",
		title: "Smart alerts",
		icon: BellRingIcon,
		body: "Daily digests, quiet hours, and alerts that group related changes into one.",
	},
	{
		time: "Oct 2026",
		dateTime: "2026-10",
		title: "Public API",
		icon: BoxIcon,
		body: "A versioned REST API with webhooks for every event in a workspace.",
	},
	{
		time: "Nov 2026",
		dateTime: "2026-11",
		title: "Writing assistant",
		icon: SparklesIcon,
		body: "Summaries and drafts that cite the documents they were written from.",
	},
	{
		time: "Dec 2026",
		dateTime: "2026-12",
		title: "EU region",
		icon: GlobeIcon,
		body: "Data residency in Frankfurt for new and migrated workspaces.",
	},
] as const;

type ScrollMode = "page" | "inner";

function Segmented<T extends string>({
	label,
	value,
	options,
	onChange,
}: {
	label: string;
	value: T;
	options: readonly { value: T; label: string }[];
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
							: "text-muted-foreground hover:text-foreground",
					)}
				>
					{option.label}
				</button>
			))}
		</div>
	);
}

function Switch({
	label,
	checked,
	onChange,
}: {
	label: string;
	checked: boolean;
	onChange: (checked: boolean) => void;
}) {
	return (
		<button
			type="button"
			role="switch"
			aria-checked={checked}
			onClick={() => onChange(!checked)}
			className="inline-flex cursor-pointer items-center gap-2 rounded-full py-1 pr-1 font-medium text-muted-foreground text-xs outline-none transition-colors duration-150 [-webkit-tap-highlight-color:transparent] hover:text-foreground focus-visible:ring-2 focus-visible:ring-ring/60"
		>
			<span
				aria-hidden="true"
				className={cn(
					"relative inline-flex h-4 w-7 shrink-0 rounded-full transition-colors duration-150",
					checked ? "bg-foreground" : "bg-muted-foreground/30",
				)}
			>
				<span
					className={cn(
						"absolute top-0.5 left-0.5 size-3 rounded-full bg-background shadow-xs transition-transform duration-150 ease-out",
						checked && "translate-x-3",
					)}
				/>
			</span>
			{label}
		</button>
	);
}

function TimelineRailDemo() {
	const [alternate, setAlternate] = useState(true);
	const [mode, setMode] = useState<ScrollMode>("inner");
	const [emptyList, setEmptyList] = useState(false);
	const [controlled, setControlled] = useState(false);
	const [active, setActive] = useState(-1);

	const events = emptyList ? [] : EVENTS;
	const activeEvent = active >= 0 ? events[active] : undefined;

	const rail = (
		<TimelineRail
			aria-label="Product changelog"
			alternate={alternate}
			activeIndex={controlled ? active : undefined}
			onActiveChange={setActive}
			empty="No releases yet. Ship something and it lands here."
		>
			{events.map((event) => (
				<TimelineRail.Event
					key={event.dateTime}
					time={event.time}
					dateTime={event.dateTime}
					title={event.title}
					icon={event.icon}
				>
					{event.body}
				</TimelineRail.Event>
			))}
		</TimelineRail>
	);

	return (
		<div className="flex w-full max-w-2xl flex-col gap-4 py-2">
			<section className="flex flex-col gap-3 rounded-2xl border border-border/80 bg-card/60 p-4 shadow-xs">
				<div className="flex flex-wrap items-center justify-between gap-3">
					<span className="font-medium text-muted-foreground text-xs">
						Scrolls with
					</span>
					<Segmented
						label="Scroll container"
						value={mode}
						options={[
							{ value: "inner", label: "Inner scroller" },
							{ value: "page", label: "Page" },
						]}
						onChange={(next) => {
							setMode(next);
							setActive(-1);
						}}
					/>
				</div>
				<div className="grid grid-cols-2 justify-items-start gap-x-4 gap-y-1.5 sm:grid-cols-3">
					<Switch
						label="Alternate"
						checked={alternate}
						onChange={setAlternate}
					/>
					<Switch
						label="Empty"
						checked={emptyList}
						onChange={(next) => {
							setEmptyList(next);
							setActive(-1);
						}}
					/>
					<Switch
						label="Controlled"
						checked={controlled}
						onChange={setControlled}
					/>
				</div>
				<label className="flex items-center gap-3 font-medium text-muted-foreground text-xs">
					<span className="shrink-0">Active</span>
					<input
						type="range"
						min={-1}
						max={Math.max(-1, events.length - 1)}
						step={1}
						value={active}
						disabled={!controlled || events.length === 0}
						onChange={(event) => setActive(Number(event.target.value))}
						className="h-4 min-w-0 flex-1 cursor-pointer accent-foreground disabled:cursor-not-allowed disabled:opacity-40"
					/>
					<span className="w-28 shrink-0 truncate text-right text-foreground tabular-nums">
						{activeEvent ? `${active + 1} · ${activeEvent.title}` : "None"}
					</span>
				</label>
			</section>

			{mode === "inner" ? (
				<div
					key="inner"
					className="h-[26rem] overflow-y-auto overscroll-contain rounded-2xl border border-border/80 bg-card px-5 py-6 shadow-xs sm:px-6"
				>
					{rail}
				</div>
			) : (
				<div
					key="page"
					className="rounded-2xl border border-border/80 bg-card px-5 py-6 shadow-xs sm:px-6"
				>
					{rail}
				</div>
			)}
		</div>
	);
}

export default TimelineRailDemo;
