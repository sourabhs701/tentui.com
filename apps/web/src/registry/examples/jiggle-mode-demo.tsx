"use client";

import {
	CalendarDays,
	Camera,
	CloudSun,
	type LucideIcon,
	Mail,
	MapPin,
	MessageCircle,
	Music2,
	NotebookPen,
	Settings,
} from "lucide-react";
import { MotionConfig } from "motion/react";
import { useId, useMemo, useState } from "react";

import { cn } from "@/lib/utils";
import { JiggleMode } from "@/registry/components/jiggle-mode/jiggle-mode";

type App = {
	id: string;
	label: string;
	icon: LucideIcon;
	gradient: string;
	deletable?: boolean;
};

const APPS: App[] = [
	{
		id: "messages",
		label: "Messages",
		icon: MessageCircle,
		gradient: "from-[#6ee787] to-[#1fae4b]",
	},
	{
		id: "camera",
		label: "Camera",
		icon: Camera,
		gradient: "from-[#9ca3af] to-[#4b5563]",
	},
	{
		id: "music",
		label: "Music",
		icon: Music2,
		gradient: "from-[#ff7a93] to-[#f0284a]",
	},
	{
		id: "maps",
		label: "Maps",
		icon: MapPin,
		gradient: "from-[#7cc4ff] to-[#2f7cf6]",
	},
	{
		id: "calendar",
		label: "Calendar",
		icon: CalendarDays,
		gradient: "from-[#ffb36b] to-[#f26a1b]",
	},
	{
		id: "weather",
		label: "Weather",
		icon: CloudSun,
		gradient: "from-[#67d4f5] to-[#2563eb]",
	},
	{
		id: "mail",
		label: "Mail",
		icon: Mail,
		gradient: "from-[#6aa8ff] to-[#1d5ff0]",
	},
	{
		id: "notes",
		label: "Notes",
		icon: NotebookPen,
		gradient: "from-[#ffe27a] to-[#f5b800]",
	},
	{
		id: "settings",
		label: "Settings",
		icon: Settings,
		gradient: "from-[#a1a1aa] to-[#52525b]",
		deletable: false,
	},
];

const COLUMN_OPTIONS = [2, 3, 4] as const;

function AppTile({ app }: { app: App }) {
	const Icon = app.icon;
	return (
		<div className="flex w-14 flex-col items-center gap-1.5">
			<div
				className={cn(
					"grid size-14 place-items-center rounded-[1.1rem] bg-gradient-to-b text-white shadow-[inset_0_1px_0_rgb(255_255_255/0.3),inset_0_-1px_0_rgb(0_0_0/0.12)]",
					app.gradient,
				)}
			>
				<Icon className="size-6" strokeWidth={2} aria-hidden="true" />
			</div>
			<span className="-mx-2 w-[calc(100%+1rem)] truncate text-center text-[11px] text-foreground/80">
				{app.label}
			</span>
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
				"cursor-pointer rounded-full border border-border/80 px-2.5 py-1 font-medium text-[11.5px] outline-none transition-[background-color,color] duration-150 [-webkit-tap-highlight-color:transparent] focus-visible:outline-2 focus-visible:outline-ring focus-visible:outline-solid focus-visible:outline-offset-2",
				pressed
					? "bg-foreground text-background"
					: "bg-muted/40 text-muted-foreground [@media(hover:hover)_and_(pointer:fine)]:hover:text-foreground",
			)}
		>
			{children}
		</button>
	);
}

function JiggleModeDemo() {
	const sliderId = useId();
	const [apps, setApps] = useState<App[]>(APPS);
	const [editing, setEditing] = useState(false);
	const [deletable, setDeletable] = useState(true);
	const [undoSeconds, setUndoSeconds] = useState(4);
	const [columns, setColumns] = useState<(typeof COLUMN_OPTIONS)[number]>(3);
	const [reduceMotion, setReduceMotion] = useState(false);
	const [lastEvent, setLastEvent] = useState(
		"Long-press an app or press Edit.",
	);

	// With deletion off every app keeps its tile but loses its badge.
	const items = useMemo(
		() =>
			deletable
				? apps
				: apps.map((app) => ({ ...app, deletable: false as const })),
		[apps, deletable],
	);

	return (
		<MotionConfig reducedMotion={reduceMotion ? "always" : "user"}>
			<div className="flex w-full max-w-lg flex-col gap-4 px-2 py-2 sm:px-0">
				<section className="flex flex-col gap-4 rounded-2xl border border-border/80 bg-card/60 p-4 shadow-xs sm:p-5">
					<div className="flex flex-wrap items-center gap-2">
						<div
							role="group"
							aria-label="Columns"
							className="inline-flex items-center rounded-full border border-border/80 bg-muted/40 p-0.5"
						>
							{COLUMN_OPTIONS.map((option) => (
								<button
									key={option}
									type="button"
									aria-pressed={columns === option}
									aria-label={`${option} columns`}
									onClick={() => setColumns(option)}
									className={cn(
										"cursor-pointer rounded-full px-2.5 py-1 font-medium text-[11.5px] tabular-nums outline-none transition-[background-color,color] duration-150 [-webkit-tap-highlight-color:transparent] focus-visible:outline-2 focus-visible:outline-ring focus-visible:outline-solid focus-visible:outline-offset-2",
										columns === option
											? "bg-background text-foreground shadow-xs"
											: "text-muted-foreground [@media(hover:hover)_and_(pointer:fine)]:hover:text-foreground",
									)}
								>
									{option} col
								</button>
							))}
						</div>
						<label
							htmlFor={sliderId}
							className="flex items-center gap-2 text-[11.5px] text-muted-foreground"
						>
							Undo window
							<input
								id={sliderId}
								type="range"
								min={0}
								max={8}
								step={1}
								value={undoSeconds}
								onChange={(event) => setUndoSeconds(Number(event.target.value))}
								className="h-1 w-20 cursor-pointer accent-foreground"
							/>
							<span className="w-6 font-medium text-foreground tabular-nums">
								{undoSeconds === 0 ? "off" : `${undoSeconds}s`}
							</span>
						</label>
					</div>
					<div className="flex flex-wrap items-center gap-2">
						<Toggle pressed={deletable} onPressedChange={setDeletable}>
							Deletable items
						</Toggle>
						<Toggle pressed={reduceMotion} onPressedChange={setReduceMotion}>
							Reduced motion
						</Toggle>
						<button
							type="button"
							onClick={() => {
								setApps(APPS);
								setLastEvent("Reset to all nine apps.");
							}}
							className="cursor-pointer rounded-full border border-border/80 bg-muted/40 px-2.5 py-1 font-medium text-[11.5px] text-muted-foreground outline-none transition-colors duration-150 [-webkit-tap-highlight-color:transparent] focus-visible:outline-2 focus-visible:outline-ring focus-visible:outline-solid focus-visible:outline-offset-2 [@media(hover:hover)_and_(pointer:fine)]:hover:text-foreground"
						>
							Reset
						</button>
					</div>

					<div className="rounded-[1.75rem] border border-border/70 bg-muted/30 px-3 pt-4 pb-2 sm:px-5">
						<JiggleMode
							items={items}
							onItemsChange={(next) => {
								// Keep the original deletable flags when the toggle is off.
								const byId = new Map(APPS.map((app) => [app.id, app]));
								setApps(
									next.map((app) => ({
										...app,
										deletable: byId.get(app.id)?.deletable,
									})),
								);
							}}
							editing={editing}
							onEditingChange={setEditing}
							onDelete={(_, app) => setLastEvent(`onDelete: ${app.label}`)}
							onRestore={(_, app) => setLastEvent(`onRestore: ${app.label}`)}
							undoMs={undoSeconds * 1000}
							label="Home screen apps"
							renderItem={(app) => <AppTile app={app} />}
							className="gap-3"
						>
							<div className="flex items-center justify-between">
								<span className="font-medium text-[13px]">
									{apps.length} apps
								</span>
								<JiggleMode.Toggle />
							</div>
							<JiggleMode.Grid
								columns={columns}
								className={cn(
									"gap-y-4 pt-2",
									columns === 4 ? "gap-x-3" : "gap-x-6",
								)}
							/>
							<JiggleMode.Undo />
						</JiggleMode>
					</div>

					<div className="min-h-5 px-1 font-mono text-[11px] text-muted-foreground">
						{lastEvent}
					</div>
					<div className="-mt-3 truncate px-1 font-mono text-[11px] text-muted-foreground/80">
						order: {apps.map((app) => app.id).join(", ")}
					</div>
				</section>
			</div>
		</MotionConfig>
	);
}

export default JiggleModeDemo;
