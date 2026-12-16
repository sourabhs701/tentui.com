"use client";

import {
	CalendarDays,
	Camera,
	type LucideIcon,
	MapPin,
	MessageCircle,
	Music2,
	Settings,
} from "lucide-react";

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
		id: "settings",
		label: "Settings",
		icon: Settings,
		gradient: "from-[#a1a1aa] to-[#52525b]",
		deletable: false,
	},
];

function AppTile({ app }: { app: App }) {
	const Icon = app.icon;
	return (
		<div className="flex w-14 flex-col items-center gap-1.5">
			<div
				className={`grid size-14 place-items-center rounded-[1.1rem] bg-gradient-to-b text-white shadow-[inset_0_1px_0_rgb(255_255_255/0.3),inset_0_-1px_0_rgb(0_0_0/0.12)] ${app.gradient}`}
			>
				<Icon className="size-6" strokeWidth={2} aria-hidden="true" />
			</div>
			<span className="-mx-2 w-[calc(100%+1rem)] truncate text-center text-[11px] text-foreground/80">
				{app.label}
			</span>
		</div>
	);
}

function JiggleModePreview() {
	return (
		<div className="w-full max-w-[18.5rem] rounded-[1.75rem] border border-border/70 bg-muted/30 px-5 pt-4 pb-2 shadow-xs">
			<JiggleMode
				defaultItems={APPS}
				defaultEditing
				label="Home screen apps"
				renderItem={(app) => <AppTile app={app} />}
				className="gap-3"
			>
				<div className="flex items-center justify-between">
					<span className="font-medium text-[13px]">Home screen</span>
					<JiggleMode.Toggle />
				</div>
				<JiggleMode.Grid columns={3} className="gap-x-6 gap-y-4 pt-2" />
				<JiggleMode.Undo />
			</JiggleMode>
		</div>
	);
}

export default JiggleModePreview;
