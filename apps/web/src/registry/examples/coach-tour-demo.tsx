"use client";

import {
	BellIcon,
	CircleCheckIcon,
	FolderIcon,
	HomeIcon,
	InboxIcon,
	PlayIcon,
	PlusIcon,
	SettingsIcon,
	UserPlusIcon,
} from "lucide-react";
import { useId, useMemo, useRef, useState } from "react";

import { cn } from "@/lib/utils";
import {
	CoachTour,
	type CoachTourStep,
} from "@/registry/components/coach-tour/coach-tour";

const BASE_STEPS: CoachTourStep[] = [
	{
		target: "[data-tour='nav']",
		title: "Your workspace",
		body: "Jump between home, your inbox and every project from here.",
	},
	{
		target: "[data-tour='new-project']",
		title: "Create a project",
		body: "Projects hold boards, docs and files for one piece of work.",
	},
	{
		target: "[data-tour='invite']",
		title: "Invite your team",
		body: "Add collaborators so everyone works from the same plan.",
	},
	{
		target: "[data-tour='activity']",
		title: "Catch up on activity",
		body: "Mentions, reviews and status changes collect here.",
	},
	{
		target: "[data-tour='status']",
		title: "Always in sync",
		body: "Sits at the bottom edge, so the card flips above it.",
	},
];

const MISSING_STEP: CoachTourStep = {
	target: "[data-tour='billing']",
	title: "Billing",
	body: "This target is not on the page, so the tour skips it.",
};

const NAV = [
	{ label: "Home", icon: HomeIcon },
	{ label: "Inbox", icon: InboxIcon },
	{ label: "Settings", icon: SettingsIcon },
] as const;

function Toggle({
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
			className="inline-flex cursor-pointer items-center gap-2 rounded-full py-1 font-medium text-muted-foreground text-xs outline-none [-webkit-tap-highlight-color:transparent] hover:text-foreground focus-visible:ring-2 focus-visible:ring-ring/60"
		>
			<span
				className={cn(
					"relative h-4 w-7 rounded-full transition-colors duration-150",
					checked ? "bg-foreground" : "bg-foreground/20",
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

function CoachTourDemo() {
	const frameRef = useRef<HTMLDivElement>(null);
	const [open, setOpen] = useState(false);
	const [stepIndex, setStepIndex] = useState(0);
	const [overlayDismiss, setOverlayDismiss] = useState(true);
	const [withMissing, setWithMissing] = useState(false);
	const [padding, setPadding] = useState(8);
	const [lastEvent, setLastEvent] = useState("Not started");
	const paddingId = useId();

	const steps = useMemo(
		() =>
			withMissing
				? [...BASE_STEPS.slice(0, 2), MISSING_STEP, ...BASE_STEPS.slice(2)]
				: BASE_STEPS,
		[withMissing],
	);

	const start = () => {
		setStepIndex(0);
		setOpen(true);
		setLastEvent("Touring");
	};

	return (
		<div className="flex w-full max-w-xl flex-col gap-4 px-2 py-2 sm:px-0">
			<section className="flex flex-col gap-3 rounded-2xl border border-border/80 bg-card/60 p-4 shadow-xs sm:p-5">
				<div className="flex flex-wrap items-center justify-between gap-3">
					<button
						type="button"
						onClick={start}
						data-slot="coach-tour-start"
						className="inline-flex h-8 cursor-pointer items-center gap-1.5 rounded-lg bg-primary px-3 font-medium text-primary-foreground text-xs outline-none transition-[background-color,transform] duration-150 ease-out [-webkit-tap-highlight-color:transparent] hover:bg-primary/90 focus-visible:ring-3 focus-visible:ring-ring/50 active:scale-[0.97]"
					>
						<PlayIcon aria-hidden="true" className="size-3" />
						Start tour
					</button>
					<p
						aria-live="polite"
						className="font-mono text-muted-foreground text-xs tabular-nums"
					>
						{open ? `Step ${stepIndex + 1} of ${steps.length}` : lastEvent}
					</p>
				</div>
				<div className="flex flex-wrap items-center gap-x-4 gap-y-2">
					<Toggle
						label="Click overlay to dismiss"
						checked={overlayDismiss}
						onChange={setOverlayDismiss}
					/>
					<Toggle
						label="Add a missing step"
						checked={withMissing}
						onChange={setWithMissing}
					/>
				</div>
				<div className="flex items-center gap-3">
					<label
						htmlFor={paddingId}
						className="shrink-0 font-medium text-muted-foreground text-xs"
					>
						Padding
					</label>
					<input
						id={paddingId}
						type="range"
						min={0}
						max={20}
						step={1}
						value={padding}
						onChange={(event) => setPadding(Number(event.target.value))}
						className="h-1 w-full cursor-pointer accent-foreground"
					/>
					<output
						htmlFor={paddingId}
						className="w-10 shrink-0 text-right font-mono text-muted-foreground text-xs tabular-nums"
					>
						{padding} px
					</output>
				</div>
			</section>

			<div
				ref={frameRef}
				data-slot="coach-tour-demo-frame"
				className="relative isolate h-[26rem] overflow-hidden rounded-2xl border border-border/80 bg-background shadow-xs"
			>
				<div className="flex h-full">
					<nav
						data-tour="nav"
						aria-label="Workspace"
						className="hidden w-36 shrink-0 flex-col gap-1 border-border/70 border-r p-3 sm:flex"
					>
						<div className="mb-2 flex items-center gap-2 px-1">
							<span className="size-5 rounded-md bg-foreground" />
							<span className="font-semibold text-foreground text-sm">
								Acme
							</span>
						</div>
						{NAV.map((item, i) => (
							<span
								key={item.label}
								className={cn(
									"flex items-center gap-2 rounded-lg px-2 py-1.5 text-sm",
									i === 0
										? "bg-muted font-medium text-foreground"
										: "text-muted-foreground",
								)}
							>
								<item.icon aria-hidden="true" className="size-3.5" />
								{item.label}
							</span>
						))}
					</nav>

					<div className="flex min-w-0 flex-1 flex-col">
						<div className="flex items-center gap-2 border-border/70 border-b px-4 py-3">
							<div
								data-tour="nav"
								className="flex items-center gap-2 sm:hidden"
							>
								<span className="size-5 rounded-md bg-foreground" />
								<span className="font-semibold text-foreground text-sm">
									Acme
								</span>
							</div>
							<p className="hidden font-semibold text-foreground text-sm sm:block">
								Projects
							</p>
							<div className="ml-auto flex items-center gap-1.5">
								<span
									data-tour="activity"
									className="grid size-8 place-items-center rounded-lg border border-border/80 text-muted-foreground"
								>
									<BellIcon aria-hidden="true" className="size-3.5" />
								</span>
								<span
									data-tour="invite"
									className="inline-flex h-8 items-center gap-1.5 rounded-lg border border-border/80 px-2.5 font-medium text-foreground text-xs"
								>
									<UserPlusIcon aria-hidden="true" className="size-3.5" />
									Invite
								</span>
							</div>
						</div>

						<div className="flex flex-1 flex-col gap-2 p-4">
							{["Website refresh", "Mobile onboarding", "Billing v2"].map(
								(name) => (
									<div
										key={name}
										className="flex items-center gap-3 rounded-xl border border-border/70 bg-card/60 px-3 py-2.5"
									>
										<FolderIcon
											aria-hidden="true"
											className="size-4 text-muted-foreground"
										/>
										<span className="flex-1 truncate font-medium text-foreground text-sm">
											{name}
										</span>
									</div>
								),
							)}
							<span
								data-tour="new-project"
								className="inline-flex h-9 items-center justify-center gap-1.5 rounded-xl border border-border border-dashed font-medium text-muted-foreground text-sm"
							>
								<PlusIcon aria-hidden="true" className="size-4" />
								New project
							</span>
						</div>

						<div
							data-tour="status"
							className="mx-4 mb-3 flex items-center gap-2 rounded-lg bg-muted/60 px-3 py-2 text-muted-foreground text-xs"
						>
							<CircleCheckIcon
								aria-hidden="true"
								className="size-3.5 text-emerald-500"
							/>
							All changes synced
						</div>
					</div>
				</div>

				<CoachTour
					steps={steps}
					container={frameRef}
					open={open}
					onOpenChange={setOpen}
					stepIndex={stepIndex}
					onStepChange={setStepIndex}
					padding={padding}
					dismissOnOverlayClick={overlayDismiss}
					onComplete={() => setLastEvent("Completed")}
					onDismiss={(index) => setLastEvent(`Dismissed on step ${index + 1}`)}
				/>
			</div>
		</div>
	);
}

export default CoachTourDemo;
